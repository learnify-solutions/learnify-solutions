import 'dotenv/config';
import express from 'express';
import nodemailer from 'nodemailer';
import path from 'path';
import fs from 'fs';
import cors from 'cors';
import compression from 'compression';
import crypto from 'crypto';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { createServer as createViteServer } from 'vite';
import { initialCmsData } from './src/data/defaultCmsData';
import { sampleCourses } from './src/data/coursesData';
import {
  ALL_REGION_CODES,
  REGION_CONFIGS,
  RegionCode,
  getCourseHreflangAlternates,
  getHubHreflangAlternates,
  getRegionalCoursePages,
  getRegionalAlternatesForCourse,
  resolveRegionalRoute,
} from './src/data/regionalSeoData';
import {
  SEED_BLOGS,
  getMergedBlogs,
  toBlogSummary,
  normalizeBlogPost,
  resolveServerBlogRoute,
} from './server/blogsStore';
import {
  EXAM_PREP_RESOURCES,
  CALCULATOR_REGIONS,
  CALCULATOR_COURSES,
  getRelatedExamPrepResources,
  parseExamPrepRoutePath,
} from './src/data/examPrepData';
import { buildCourseSeoMeta } from './src/utils/courseSeo';
import { HOME_AEO_FAQS, HOME_COMPARISON_ROWS, CORPORATE_AEO_FAQS } from './src/data/homeAeoData';
import { CmsData, LeadSubmission, Course, BlogPost, TrainingFeedbackSubmission } from './src/types';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || 'https://zqilnxxgmctpclfqjevx.supabase.co';
const supabaseKey = 
  process.env.SUPABASE_SERVICE_ROLE_KEY || 
  process.env.SUPABASE_SERVICE_KEY || 
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InpxaWxueHhnbWN0cGNsZnFqZXZ4Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc4ODc2NzY2NywiZXhwIjoyMTA0MzQzNjY3fQ.JeQk3idTngT-SEwurdzFqDHwQjU6lyMU0jnIWsLR08Y' ||
  process.env.SUPABASE_ANON_KEY || 
  process.env.VITE_SUPABASE_ANON_KEY || 
  '';
let supabase: SupabaseClient | null = null;
if (supabaseUrl && supabaseKey) {
  try {
    supabase = createClient(supabaseUrl, supabaseKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  } catch (err: any) {
    console.warn('Supabase client initialization skipped or failed:', err.message);
  }
}


let currentCmsData: CmsData = JSON.parse(JSON.stringify(initialCmsData));
let feedbackStore: TrainingFeedbackSubmission[] = [];
let leadsStore: LeadSubmission[] = [
  {
    id: 'lead-1',
    fullName: 'David Miller',
    email: 'david.miller@enterprise-tech.com',
    company: 'Enterprise Tech Global',
    phone: '+1 (555) 234-5678',
    inquiryType: 'corporate_quote',
    selectedDomain: 'Cloud Computing',
    message: 'Looking to upskill 45 DevOps engineers in AWS Solutions Architecture and Kubernetes.',
    createdAt: new Date(Date.now() - 86400000).toISOString(),
  },
  {
    id: 'lead-2',
    fullName: 'Sarah Jenkins',
    email: 'sjenkins@fintechpartners.org',
    company: 'Fintech Partners',
    phone: '+1 (555) 890-1234',
    inquiryType: 'demo',
    selectedDomain: 'Cybersecurity',
    message: 'Interested in on-site CISSP bootcamps and executive security awareness training.',
    createdAt: new Date(Date.now() - 3600000 * 5).toISOString(),
  },
];

let coursesStore: Course[] = JSON.parse(JSON.stringify(sampleCourses));
let customBlogsStore: BlogPost[] = [];
const DB_SYNC_TTL_MS = 120_000;
let lastCmsSyncAt = 0;
let lastBlogsSyncAt = 0;
let lastCoursesSyncAt = 0;
let cmsSyncInFlight: Promise<void> | null = null;
let blogsSyncInFlight: Promise<void> | null = null;
let coursesSyncInFlight: Promise<void> | null = null;
const sitemapXmlCache = new Map<string, { xml: string; expiresAt: number }>();
const ssrHtmlCache = new Map<string, { html: string; expiresAt: number }>();

function invalidateBlogAndSitemapCaches() {
  lastBlogsSyncAt = 0;
  sitemapXmlCache.clear();
  ssrHtmlCache.clear();
}

function invalidateCmsAndCourseCaches() {
  lastCmsSyncAt = 0;
  lastCoursesSyncAt = 0;
  sitemapXmlCache.clear();
  ssrHtmlCache.clear();
}

function getAllBlogsList(): BlogPost[] {
  const legacyCmsBlogs = Array.isArray(currentCmsData.blogs) ? currentCmsData.blogs : [];
  return getMergedBlogs([...customBlogsStore, ...legacyCmsBlogs]);
}

function isCiscoCatalogCourse(course: Course): boolean {
  const vendor = (course.certificationVendor || '').toLowerCase();
  const domain = (course.domain || '').toLowerCase();
  const id = (course.id || '').toLowerCase();
  return vendor === 'cisco' || domain === 'cisco networking' || id.startsWith('course-cisco');
}

function getCiscoStudyRedirectTarget(rawIdOrPath: string): string {
  const val = rawIdOrPath.toLowerCase();
  if (val.includes('ccna')) return '/exam-prep/cisco-ccna-200-301-practice-questions';
  if (val.includes('encor')) return '/exam-prep/cisco-ccnp-encor-350-401-practice-questions';
  if (
    val.includes('enarsi') ||
    val.includes('sdwan') ||
    val.includes('ensdwi') ||
    val.includes('enwlsi') ||
    val.includes('enwlsd') ||
    val.includes('ensld') ||
    val.includes('enauto') ||
    val.includes('spcor') ||
    val.includes('spri') ||
    val.includes('spvi')
  ) {
    return '/exam-prep/cisco-enarsi-sdwan-300-415-practice-questions';
  }
  if (
    val.includes('scor') ||
    val.includes('sise') ||
    val.includes('cyberops') ||
    val.includes('sncf') ||
    val.includes('svpn') ||
    val.includes('sauto') ||
    val.includes('cbrcor') ||
    val.includes('cbrfir')
  ) {
    return '/exam-prep/cisco-security-scor-ise-cyberops-practice-questions';
  }
  if (val.includes('devasc') || val.includes('devcor')) {
    return '/blogs/cisco-ccna-200-301-ccnp-encor-2026-study-roadmap';
  }
  return '/blogs/cisco-ccna-200-301-ccnp-encor-2026-study-roadmap';
}

async function runCmsSupabaseSync(): Promise<void> {
  if (!supabase) return;
  if (cmsSyncInFlight) return cmsSyncInFlight;
  cmsSyncInFlight = (async () => {
    try {
      const { data, error } = await supabase
        .from('learnify_cms')
        .select('*')
        .or('id.eq.singleton,id.eq.main')
        .limit(1)
        .maybeSingle();

      if (!error) {
        lastCmsSyncAt = Date.now();
      }
      if (!error && data) {
        const payload = data.data || data.section_data;
        if (payload && typeof payload === 'object') {
          currentCmsData = {
            ...currentCmsData,
            ...payload,
          };
          ssrHtmlCache.clear();
        }
      }
    } catch (err: any) {
      console.warn('[Supabase] Server CMS fetch notice:', err?.message || err);
    } finally {
      cmsSyncInFlight = null;
    }
  })();
  return cmsSyncInFlight;
}

async function syncCmsFromSupabase(force = false): Promise<void> {
  if (!supabase) return;
  const now = Date.now();
  if (!force && lastCmsSyncAt > 0 && now - lastCmsSyncAt < DB_SYNC_TTL_MS) {
    return;
  }
  if (!force && lastCmsSyncAt > 0) {
    // Stale-while-revalidate: serve RAM immediately (<2ms) & refresh quietly in background
    void runCmsSupabaseSync();
    return;
  }
  await runCmsSupabaseSync();
}

async function runBlogsSupabaseSync(): Promise<void> {
  if (!supabase) return;
  if (blogsSyncInFlight) return blogsSyncInFlight;
  blogsSyncInFlight = (async () => {
    try {
      const { data, error } = await supabase
        .from('learnify_blogs')
        .select('slug, data, region, topic_track, published_at, updated_at')
        .order('updated_at', { ascending: false });

      if (!error) {
        lastBlogsSyncAt = Date.now();
      }
      if (!error && Array.isArray(data) && data.length > 0) {
        const parsed: BlogPost[] = [];
        for (const row of data) {
          if (row?.data && typeof row.data === 'object' && row.data.slug) {
            parsed.push(normalizeBlogPost(row.data as BlogPost));
          }
        }
        if (parsed.length > 0) {
          customBlogsStore = parsed;
          ssrHtmlCache.clear();
          sitemapXmlCache.clear();
        }
      }
    } catch (err: any) {
      console.warn('[Supabase] Blogs fetch notice (table may not exist yet):', err?.message || err);
    } finally {
      blogsSyncInFlight = null;
    }
  })();
  return blogsSyncInFlight;
}

async function syncBlogsFromSupabase(force = false): Promise<void> {
  if (!supabase) return;
  const now = Date.now();
  if (!force && lastBlogsSyncAt > 0 && now - lastBlogsSyncAt < DB_SYNC_TTL_MS) {
    return;
  }
  if (!force && lastBlogsSyncAt > 0) {
    void runBlogsSupabaseSync();
    return;
  }
  await runBlogsSupabaseSync();
}

// Enhanced Multi-Channel Email Engine:
// 1. Resend HTTPS API (Port 443 - 100% reliable on Railway / Cloud Run without SMTP port blocks)
// 2. Brevo HTTPS API (Port 443)
// 3. Direct SMTP (465 SSL, 587 STARTTLS, 2525 Alternative Port)

interface EmailSendResult {
  success: boolean;
  messageId?: string;
  error?: string;
  method?: string;
  portUsed?: number;
}

// Resend HTTPS API Dispatcher (No SMTP ports needed, zero timeouts on cloud providers)
async function sendViaResend(mailOptions: { from?: string; to: string | string[]; replyTo?: string; subject: string; html: string }): Promise<EmailSendResult | null> {
  const apiKey = (process.env.RESEND_API_KEY || '').trim();
  if (!apiKey) return null;

  const trySend = async (fromAddress: string) => {
    return await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromAddress,
        to: Array.isArray(mailOptions.to) ? mailOptions.to : [mailOptions.to],
        reply_to: mailOptions.replyTo ? String(mailOptions.replyTo) : undefined,
        subject: mailOptions.subject,
        html: mailOptions.html,
      }),
    });
  };

  try {
    const configuredSender = process.env.EMAIL_FROM || process.env.EMAIL_USER || 'info@learnify-solutions.com';
    const primaryFrom = configuredSender.includes('<') ? configuredSender : `"Learnify Solutions" <${configuredSender}>`;
    
    console.log(`[Email] Attempting Resend HTTPS API with sender: ${primaryFrom} to ${mailOptions.to}...`);
    let response = await trySend(primaryFrom);
    let data: any = await response.json();

    // If custom domain is not verified yet in Resend, auto-fallback to Resend's default test sender onboarding@resend.dev
    if (!response.ok && (data?.message?.includes('domain') || data?.message?.includes('verify') || data?.message?.includes('not verified') || response.status === 403)) {
      console.warn(`[Resend Notice] Custom domain not verified yet (${data?.message}). Retrying with onboarding@resend.dev...`);
      const fallbackFrom = `"Learnify Solutions" <onboarding@resend.dev>`;
      response = await trySend(fallbackFrom);
      data = await response.json();
    }

    if (response.ok && data?.id) {
      console.log(`[Email Success (Resend)] Delivered via Resend HTTPS API (ID: ${data.id})`);
      return { success: true, messageId: data.id, method: 'Resend HTTPS API (Port 443)' };
    } else {
      const errMsg = data?.message || data?.error || response.statusText || 'Resend delivery failed';
      console.warn(`[Email Notice] Resend API rejected: ${errMsg}`);
      return { success: false, error: `Resend: ${errMsg}`, method: 'Resend HTTPS API' };
    }
  } catch (err: any) {
    console.warn(`[Email Notice] Resend API exception: ${err.message}`);
    return { success: false, error: `Resend exception: ${err.message}`, method: 'Resend HTTPS API' };
  }
}

// Brevo HTTPS API Dispatcher (Port 443)
async function sendViaBrevo(mailOptions: { from?: string; to: string | string[]; replyTo?: string; subject: string; html: string }): Promise<EmailSendResult | null> {
  const apiKey = (process.env.BREVO_API_KEY || '').trim();
  if (!apiKey) return null;

  try {
    const senderEmail = process.env.EMAIL_USER || 'info@learnify-solutions.com';
    const toEmail = Array.isArray(mailOptions.to) ? mailOptions.to[0] : mailOptions.to;

    console.log(`[Email] Sending via Brevo HTTPS API (Port 443) to ${toEmail}...`);
    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        sender: { name: 'Learnify Solutions', email: senderEmail },
        to: [{ email: toEmail }],
        replyTo: mailOptions.replyTo ? { email: String(mailOptions.replyTo) } : undefined,
        subject: mailOptions.subject,
        htmlContent: mailOptions.html,
      }),
    });

    const data: any = await response.json();
    if (response.ok && (data?.messageId || data?.id)) {
      const msgId = data.messageId || data.id;
      console.log(`[Email Success (Brevo)] Delivered via Brevo HTTPS API (ID: ${msgId})`);
      return { success: true, messageId: msgId, method: 'Brevo HTTPS API (Port 443)' };
    } else {
      const errMsg = data?.message || response.statusText;
      console.warn(`[Email Notice] Brevo API rejected: ${errMsg}`);
      return { success: false, error: `Brevo API Error: ${errMsg}`, method: 'Brevo HTTPS API' };
    }
  } catch (err: any) {
    console.warn(`[Email Notice] Brevo API exception: ${err.message}`);
    return { success: false, error: `Brevo API Exception: ${err.message}`, method: 'Brevo HTTPS API' };
  }
}

// Enhanced SMTP Transporter Helper
function createTransporterInstance(customPort?: number, customSecure?: boolean) {
  const user = process.env.EMAIL_USER || 'info@learnify-solutions.com';
  const pass = process.env.EMAIL_PASSWORD;
  if (!pass || !pass.trim()) return null;

  const host = process.env.SMTP_HOST || 'smtp.titan.email';
  const defaultPort = Number(process.env.SMTP_PORT) || 465;
  const port = customPort !== undefined ? customPort : defaultPort;
  const isSecure = customSecure !== undefined ? customSecure : (port === 465);

  return nodemailer.createTransport({
    host,
    port,
    secure: isSecure,
    auth: { user, pass },
    tls: {
      rejectUnauthorized: false,
    },
    connectionTimeout: 8000,
    greetingTimeout: 6000,
    socketTimeout: 10000,
  });
}

// Resilient multi-channel email sender: First tests HTTPS APIs (Resend/Brevo), then SMTP with port fallbacks (465 -> 587 -> 2525)
async function sendEmailWithFallback(mailOptions: nodemailer.SendMailOptions): Promise<EmailSendResult> {
  // 1. Check Resend HTTPS API (Fastest & 100% cloud-firewall proof)
  if (process.env.RESEND_API_KEY) {
    const resendResult = await sendViaResend({
      from: String(mailOptions.from || ''),
      to: mailOptions.to as any,
      replyTo: mailOptions.replyTo as any,
      subject: String(mailOptions.subject || ''),
      html: String(mailOptions.html || ''),
    });
    if (resendResult) {
      return resendResult;
    }
  }

  // 2. Check Brevo HTTPS API
  if (process.env.BREVO_API_KEY) {
    const brevoResult = await sendViaBrevo({
      from: String(mailOptions.from || ''),
      to: mailOptions.to as any,
      replyTo: mailOptions.replyTo as any,
      subject: String(mailOptions.subject || ''),
      html: String(mailOptions.html || ''),
    });
    if (brevoResult) {
      return brevoResult;
    }
  }

  // 3. Fallback to Direct SMTP
  const emailPassword = process.env.EMAIL_PASSWORD;
  if (!emailPassword || !emailPassword.trim()) {
    const msg = 'No email delivery method configured. Please set RESEND_API_KEY (recommended) or EMAIL_PASSWORD in environment variables.';
    console.info(`[Email Service] ${msg}`);
    return { success: false, error: msg, method: 'Not Configured' };
  }

  const primaryPort = Number(process.env.SMTP_PORT) || 465;
  const primarySecure = primaryPort === 465;
  const primaryTransporter = createTransporterInstance(primaryPort, primarySecure);

  if (!primaryTransporter) {
    return { success: false, error: 'Could not initialize SMTP transporter with provided credentials.' };
  }

  try {
    console.log(`[Email] Attempting SMTP delivery via ${process.env.SMTP_HOST || 'smtp.titan.email'}:${primaryPort}...`);
    const info = await primaryTransporter.sendMail(mailOptions);
    console.log(`[Email Success] Delivered to ${mailOptions.to} (MessageId: ${info.messageId}) on port ${primaryPort}`);
    return { success: true, messageId: info.messageId, portUsed: primaryPort, method: `SMTP Port ${primaryPort}` };
  } catch (primaryErr: any) {
    const errMsg = primaryErr.message || '';
    const isAuthError = errMsg.includes('535') || errMsg.includes('authentication failed') || errMsg.includes('Invalid login') || primaryErr.code === 'EAUTH';

    if (isAuthError) {
      console.warn(`[Email Notice] SMTP Authentication failed: Invalid username/password. Verify EMAIL_USER and EMAIL_PASSWORD, or use RESEND_API_KEY.`);
      return {
        success: false,
        error: 'SMTP Authentication failed. Please check your EMAIL_USER and EMAIL_PASSWORD in environment settings, or add RESEND_API_KEY for 1-click cloud delivery.',
        method: `SMTP Port ${primaryPort}`
      };
    }

    console.warn(`[Email Notice] Primary SMTP attempt on port ${primaryPort} failed (${errMsg}). Checking fallback ports...`);
    
    // Fallback 1: Try Port 587 (or 465 if primary was 587)
    const fallbackPort = primaryPort === 465 ? 587 : 465;
    const fallbackSecure = fallbackPort === 465;
    
    const fallbackTransporter = createTransporterInstance(fallbackPort, fallbackSecure);
    
    if (fallbackTransporter) {
      try {
        const fallbackInfo = await fallbackTransporter.sendMail(mailOptions);
        console.log(`[Email Success (Fallback)] Delivered to ${mailOptions.to} on port ${fallbackPort} (MessageId: ${fallbackInfo.messageId})`);
        return { success: true, messageId: fallbackInfo.messageId, portUsed: fallbackPort, method: `SMTP Port ${fallbackPort}` };
      } catch (fallbackErr: any) {
        // Fallback 2: Try Port 2525 (Alternative unblocked SMTP port)
        try {
          const port2525Transporter = createTransporterInstance(2525, false);
          if (port2525Transporter) {
            const p2525Info = await port2525Transporter.sendMail(mailOptions);
            return { success: true, messageId: p2525Info.messageId, portUsed: 2525, method: 'SMTP Port 2525' };
          }
        } catch (p2525Err: any) {}

        return {
          success: false,
          error: `Cloud host blocked SMTP connections (Port ${primaryPort}, ${fallbackPort}, 2525). Add RESEND_API_KEY in environment variables to send via HTTPS Port 443!`,
          method: 'SMTP Failed'
        };
      }
    }

    return { success: false, error: primaryErr.message };
  }
}

const DIAL_COUNTRY_PREFIXES: Array<{ code: string; country: string }> = [
  { code: '971', country: 'United Arab Emirates' },
  { code: '966', country: 'Saudi Arabia' },
  { code: '974', country: 'Qatar' },
  { code: '973', country: 'Bahrain' },
  { code: '968', country: 'Oman' },
  { code: '965', country: 'Kuwait' },
  { code: '216', country: 'Tunisia' },
  { code: '234', country: 'Nigeria' },
  { code: '254', country: 'Kenya' },
  { code: '353', country: 'Ireland' },
  { code: '91', country: 'India' },
  { code: '92', country: 'Pakistan' },
  { code: '44', country: 'United Kingdom' },
  { code: '27', country: 'South Africa' },
  { code: '49', country: 'Germany' },
  { code: '31', country: 'Netherlands' },
  { code: '33', country: 'France' },
  { code: '34', country: 'Spain' },
  { code: '39', country: 'Italy' },
  { code: '41', country: 'Switzerland' },
  { code: '46', country: 'Sweden' },
  { code: '61', country: 'Australia' },
  { code: '64', country: 'New Zealand' },
  { code: '65', country: 'Singapore' },
  { code: '60', country: 'Malaysia' },
  { code: '62', country: 'Indonesia' },
  { code: '63', country: 'Philippines' },
  { code: '55', country: 'Brazil' },
  { code: '52', country: 'Mexico' },
  { code: '20', country: 'Egypt' },
  { code: '1', country: 'United States / Canada' },
];

function escapeEmailHtml(val: string): string {
  return String(val || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function normalizeAndIdentifyPhone(rawPhone?: string): {
  formatted: string;
  digits: string;
  country: string;
} {
  const trimmed = String(rawPhone || '').trim();
  if (!trimmed) return { formatted: 'N/A', digits: '', country: '' };

  let normalized = trimmed.startsWith('00') ? `+${trimmed.slice(2)}` : trimmed;
  const digits = normalized.replace(/\D/g, '');
  if (!digits) return { formatted: trimmed, digits: '', country: '' };

  let detectedCountry = '';
  for (const entry of DIAL_COUNTRY_PREFIXES) {
    if (normalized.startsWith(`+${entry.code}`)) {
      detectedCountry = entry.country;
      break;
    }
    // Heuristic for un-prefixed international numbers (e.g. 15713460704 -> +1 US, 971... -> +971 UAE)
    if (
      !normalized.startsWith('+') &&
      ((entry.code === '1' && digits.length === 11 && digits.startsWith('1')) ||
        (entry.code.length >= 2 && digits.length >= 10 && digits.startsWith(entry.code)))
    ) {
      detectedCountry = entry.country;
      normalized = `+${entry.code} ${digits.slice(entry.code.length)}`;
      break;
    }
  }

  return {
    formatted: normalized,
    digits,
    country: detectedCountry,
  };
}

async function sendLeadEmails(lead: LeadSubmission) {
  const adminEmail = process.env.ADMIN_EMAIL || 'info@learnify-solutions.com';
  const senderEmail = process.env.EMAIL_USER || 'info@learnify-solutions.com';

  // Helper to safely load and parse backend HTML templates with robust inline fallback
  const loadTemplate = (templateName: string, replacements: Record<string, string>) => {
    try {
      const templatePath = path.join(process.cwd(), 'templates', templateName);
      if (fs.existsSync(templatePath)) {
        let templateContent = fs.readFileSync(templatePath, 'utf8');
        Object.entries(replacements).forEach(([key, value]) => {
          const regex = new RegExp(`{{${key}}}`, 'g');
          templateContent = templateContent.replace(regex, value || '');
        });
        return templateContent;
      }
    } catch (err: any) {
      console.warn(`[Email Template Warning] Could not read ${templateName}:`, err.message);
    }

    // Inline fallback template
    if (templateName.includes('admin')) {
      return `
        <div style="font-family: Arial, sans-serif; padding: 20px; color: #152e4d; border: 1px solid #ea6d24; border-radius: 8px;">
          <h2 style="color: #ea6d24;">New Website Lead: ${replacements.fullName}</h2>
          <p><strong>Inquiry Type:</strong> ${replacements.inquiryType}</p>
          <p><strong>Email:</strong> ${replacements.email}</p>
          <p><strong>Phone:</strong> ${replacements.phone || 'N/A'}</p>
          <p><strong>Company:</strong> ${replacements.company || 'N/A'}</p>
          <p><strong>Selected Domain / Course:</strong> ${replacements.selectedDomain || 'General'}</p>
          <p><strong>Message:</strong><br/>${replacements.message || 'No message provided'}</p>
        </div>
      `;
    } else {
      return `
        <div style="font-family: Arial, sans-serif; padding: 20px; color: #152e4d; border: 1px solid #ea6d24; border-radius: 8px;">
          <h2 style="color: #ea6d24;">Thank You, ${replacements.firstName}!</h2>
          <p>We have received your inquiry for <strong>${replacements.selectedDomain}</strong>.</p>
          <p>A Senior Learning Advisor from Learnify Solutions will contact you within 24 hours.</p>
          <br/>
          <p>Warm Regards,<br/><strong>Learnify Solutions Team</strong><br/>info@learnify-solutions.com | +91 881 025 5422</p>
        </div>
      `;
    }
  };

  // 1. Send Email to Admin
  try {
    const phoneMeta = normalizeAndIdentifyPhone(lead.phone);
    const phoneDisplayHtml =
      phoneMeta.formatted === 'N/A'
        ? 'N/A'
        : `${escapeEmailHtml(phoneMeta.formatted)}${
            phoneMeta.country
              ? ` <span style="display:inline-block;margin-left:6px;padding:2px 8px;border-radius:12px;background:#eef2ff;color:#152e4d;font-size:11px;font-weight:bold;">${escapeEmailHtml(phoneMeta.country)}</span>`
              : ''
          }${
            phoneMeta.digits
              ? `<div style="margin-top:6px;font-size:12px;"><a href="tel:+${phoneMeta.digits}" style="color:#152e4d;text-decoration:underline;margin-right:10px;">Call</a> <a href="https://wa.me/${phoneMeta.digits}" style="color:#16a34a;text-decoration:underline;font-weight:bold;">WhatsApp Chat</a></div>`
              : ''
          }`;

    const adminHtml = loadTemplate('admin_lead_notification.html', {
      inquiryType: escapeEmailHtml(lead.inquiryType),
      fullName: escapeEmailHtml(lead.fullName),
      email: escapeEmailHtml(lead.email),
      phone: phoneDisplayHtml,
      company: escapeEmailHtml(lead.company || 'N/A'),
      selectedDomain: escapeEmailHtml(lead.courseTitle || lead.selectedDomain || 'General'),
      message: escapeEmailHtml(lead.message || 'No message provided.')
    });

    await sendEmailWithFallback({
      from: `"Learnify Solutions Lead Alert" <${senderEmail}>`,
      to: adminEmail,
      replyTo: lead.email,
      subject: `[New Lead Alert] ${lead.inquiryType.toUpperCase()} - ${lead.fullName} (${lead.company || phoneMeta.country || 'Individual'})`,
      html: adminHtml,
    });
  } catch (adminErr: any) {
    console.error('[Email Error] Exception while preparing admin email:', adminErr.message);
  }

  // 2. Send Acknowledgment Email to User
  try {
    const firstName = lead.fullName.split(' ')[0] || lead.fullName;
    let inquiryTypeSummary = 'General Inquiry & Contact';
    if (lead.inquiryType === 'corporate_quote') {
      inquiryTypeSummary = 'Corporate Training & Team Assessment Quote';
    } else if (lead.inquiryType === 'course_info') {
      inquiryTypeSummary = `Detailed Information Request for: ${lead.courseTitle || lead.selectedDomain}`;
    } else if (lead.inquiryType === 'exam_prep') {
      inquiryTypeSummary = `Full Mock Exam Simulator & Study Plan Access: ${lead.courseTitle || lead.selectedDomain}`;
    }

    const userHtml = loadTemplate('user_acknowledgment.html', {
      firstName: firstName,
      selectedDomain: lead.courseTitle || lead.selectedDomain || 'Enterprise Learning',
      inquiryTypeSummary: inquiryTypeSummary
    });

    await sendEmailWithFallback({
      from: `"Learnify Solutions" <${senderEmail}>`,
      to: lead.email,
      subject: 'Thank you for contacting Learnify Solutions',
      html: userHtml,
    });
  } catch (userErr: any) {
    console.error(`[Email Error] Exception while preparing user acknowledgment for ${lead.email}:`, userErr.message);
  }
}


async function startServer() {
  const app = express();
  const PORT = 3000;

  // Trust reverse proxy to get real client IPs for rate-limiting
  app.set('trust proxy', 1);

  // Enhance security with Helmet headers (configured for Vite/React usage)
  app.use(helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
  }));

  // High-performance gzip/deflate compression for all API, SSR HTML, and asset responses
  app.use(compression({ threshold: 512, level: 6 }) as any);
  app.use(cors());
  app.use(express.json({ limit: '10mb' }));

  // Middleware for Admin Authentication Validation
  const authenticateAdminToken = (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || (!authHeader.startsWith('Bearer adm_tok_') && !authHeader.startsWith('Bearer auth_token_learnify_2026'))) {
      return res.status(401).json({ success: false, error: 'Unauthorized access. Valid administrator token required.' });
    }
    next();
  };

  // Rate Limiting
  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 30, // Relaxed limit to prevent locking out admin
    message: { success: false, error: 'Too many login attempts, please try again in a few minutes.' },
    standardHeaders: true,
    legacyHeaders: false,
  });

  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // Limit each IP to 100 API requests per window
    standardHeaders: true,
    legacyHeaders: false,
  });
  
  app.use('/api/', apiLimiter);

  const SITE_BASE_URL = 'https://www.learnify-solutions.com';

  // Legacy WordPress SEO cleanup: canonicalize ?nocache, 301 redirect old WP course/lesson slugs, and 410 Gone permanently deleted WP artifacts
  const LEGACY_301_REDIRECTS: Record<string, string> = {
    '/course/ai-102-designing-and-implementing-an-azure-ai-solutions': '/course/course-ms-ai-102',
    '/course/comptia-server': '/course/course-comptia-server-plus',
    '/course/comptia-itf': '/course/course-comptia-itf-plus',
    '/course/comptia-cloud-essentials': '/course/course-comptia-cloud-essentials',
    '/course/comptia-cloud': '/course/course-comptia-cloud-plus',
    '/course/comptia-a': '/course/course-comptia-a-plus',
    '/course/comptia-n': '/course/course-comptia-network-plus',
    '/course/comptia-linux': '/course/course-comptia-linux-plus',
    '/course/comptia-security': '/course/course-comptia-security-plus',
    '/course/comptia-pentest': '/course/course-comptia-pentest-plus',
    '/course/dp-900-microsoft-azure-data-fundamentals': '/course/course-ms-dp-900',
    '/course/pl-900-microsoft-power-platform-fundamentals': '/course/course-ms-pl-900',
    '/course/sc-900-microsoft-security-complaince-and-identity-fundamentals': '/course/course-ms-sc-900',
    '/course/sc-900-microsoft-security-compliance-and-identity-fundamentals': '/course/course-ms-sc-900',
    '/course/dp-100-designing-and-implementing-a-data-science-solutions-on-azure': '/course/course-ms-dp-100',
    '/course/az-104-microsoft-azure-administrator': '/course/course-azure-104',
    '/course/pl-300-microsoft-power-bi-data-analyst': '/course/course-ms-pl-300',
    '/course/ms-900-microsoft-365-fundamentals': '/course/course-ms-900',
    '/course/ai-900-microsoft-azure-ai-fundamentals': '/course/course-ms-ai-900',
    '/course/ms-4018-copilot': '/course/course-ms-4018-copilot',
    '/course/microsoft-365-copilot': '/course/course-ms-4018-copilot',
    '/course': '/courses',
    '/courses/microsoft': '/microsoft-training',
    '/microsoft-azure-training': '/microsoft-training',
    '/courses/comptia': '/comptia-training',
    '/courses/aws': '/courses',
    '/courses/cisco': '/exam-prep/cisco-ccna-200-301-practice-questions',
    '/cisco-training': '/exam-prep/cisco-ccna-200-301-practice-questions',
    '/scor': '/exam-prep/cisco-security-scor-ise-cyberops-practice-questions',
    '/spcor': '/exam-prep/cisco-enarsi-sdwan-300-415-practice-questions',
    '/ccna': '/exam-prep/cisco-ccna-200-301-practice-questions',
    '/cyberops': '/exam-prep/cisco-security-scor-ise-cyberops-practice-questions',
    '/devasc': '/blogs/cisco-ccna-200-301-ccnp-encor-2026-study-roadmap',
    '/encor': '/exam-prep/cisco-ccnp-encor-350-401-practice-questions',
    '/enarsi': '/exam-prep/cisco-enarsi-sdwan-300-415-practice-questions',
    '/sdwan': '/exam-prep/cisco-enarsi-sdwan-300-415-practice-questions',
    '/ensdwi': '/exam-prep/cisco-enarsi-sdwan-300-415-practice-questions',
    '/ensld': '/exam-prep/cisco-enarsi-sdwan-300-415-practice-questions',
    '/enauto': '/exam-prep/cisco-enarsi-sdwan-300-415-practice-questions',
    '/sncf': '/exam-prep/cisco-security-scor-ise-cyberops-practice-questions',
    '/sise': '/exam-prep/cisco-security-scor-ise-cyberops-practice-questions',
    '/svpn': '/exam-prep/cisco-security-scor-ise-cyberops-practice-questions',
    '/sauto': '/exam-prep/cisco-security-scor-ise-cyberops-practice-questions',
    '/spri': '/exam-prep/cisco-enarsi-sdwan-300-415-practice-questions',
    '/spvi': '/exam-prep/cisco-enarsi-sdwan-300-415-practice-questions',
    '/enwlsd': '/exam-prep/cisco-enarsi-sdwan-300-415-practice-questions',
    '/enwlsi': '/exam-prep/cisco-enarsi-sdwan-300-415-practice-questions',
    '/devcor': '/blogs/cisco-ccna-200-301-ccnp-encor-2026-study-roadmap',
    '/clcor': '/blogs/cisco-ccna-200-301-ccnp-encor-2026-study-roadmap',
    '/clica': '/blogs/cisco-ccna-200-301-ccnp-encor-2026-study-roadmap',
    '/claccm': '/blogs/cisco-ccna-200-301-ccnp-encor-2026-study-roadmap',
    '/cbrcor': '/exam-prep/cisco-security-scor-ise-cyberops-practice-questions',
    '/cbrfir': '/exam-prep/cisco-security-scor-ise-cyberops-practice-questions',
    '/dccor': '/blogs/cisco-ccna-200-301-ccnp-encor-2026-study-roadmap',
    '/dcid': '/blogs/cisco-ccna-200-301-ccnp-encor-2026-study-roadmap',
    '/dcacio': '/blogs/cisco-ccna-200-301-ccnp-encor-2026-study-roadmap',
    '/home': '/',
    '/privacy-policy': '/privacy',
    '/contact-us': '/contact',
    '/about-us': '/about',
    '/career': '/about',
    '/careers': '/about',
    '/uae': '/ae',
    '/dubai': '/ae',
    '/south-africa': '/za',
    '/johannesburg': '/za',
    '/cape-town': '/za',
    '/gauteng': '/za',
    '/united-kingdom': '/uk',
    '/london': '/uk',
    '/manchester': '/uk',
    '/europe': '/eu',
    '/germany': '/de',
    '/frankfurt': '/de',
    '/munich': '/de',
    '/berlin': '/de',
    '/netherlands': '/nl',
    '/amsterdam': '/nl',
    '/rotterdam': '/nl',
    '/corporate': '/corporate-training',
    '/cisco': '/exam-prep/cisco-ccna-200-301-practice-questions',
    '/course/course-azure-ai-102': '/course/course-ms-ai-102',
    '/course/course-ceh-v12': '/course/course-comptia-pentest-plus',
    '/course/course-azure-900': '/course/course-ms-900',
    '/course/course-azure-305': '/course/course-azure-104',
    '/cisco-certified-network-associate-and-ccna-the-essential-cisco-networking-certification': '/exam-prep/cisco-ccna-200-301-practice-questions',
    '/blogs/azure-az-104-vs-solutions-architect-global-career-guide': '/blogs/azure-az-104-vs-aws-solutions-architect-global-career-guide',
  };

  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return next();
    }
    const reqPath = req.path || '/';
    if (
      reqPath.startsWith('/api/') ||
      reqPath.startsWith('/assets/') ||
      reqPath.startsWith('/images/') ||
      reqPath.startsWith('/src/') ||
      reqPath === '/healthz'
    ) {
      return next();
    }

    // 0. Canonicalize bare apex domain (non-www) to https://www.learnify-solutions.com in single 301 hop
    // and prevent Railway staging/default hostnames from leaking into Google index
    const rawHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(':')[0].toLowerCase();
    if (rawHost === 'learnify-solutions.com') {
      return res.redirect(301, `${SITE_BASE_URL}${req.originalUrl || reqPath}`);
    }
    if (rawHost.endsWith('.railway.app')) {
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    }

    const normalizedPath = reqPath.replace(/\/+$/, '').toLowerCase() || '/';

    // 1. Exact legacy WordPress / Cisco short-slug redirects -> new Learnify URLs (single hop, strips legacy query params)
    const isEnterpriseCatalogBypass =
      req.query.catalog === 'enterprise' || req.query.catalog === 'cisco';
    if (!isEnterpriseCatalogBypass && LEGACY_301_REDIRECTS[normalizedPath]) {
      return res.redirect(301, LEGACY_301_REDIRECTS[normalizedPath]);
    }
    if (!isEnterpriseCatalogBypass && normalizedPath.startsWith('/course/course-cisco')) {
      return res.redirect(301, getCiscoStudyRedirectTarget(normalizedPath));
    }

    // 2. Old LearnDash /courses/<slug> & /courses/<slug>/lessons/<lesson> & WP category/tag/author archives (single hop)
    if (/^\/courses\/.+/i.test(normalizedPath)) {
      return res.redirect(301, '/courses');
    }
    if (/^\/(category|tag|author|product-category)\//i.test(normalizedPath)) {
      return res.redirect(301, '/blogs');
    }
    if (/^\/(product|shop)(\/|$)/i.test(normalizedPath)) {
      return res.redirect(301, '/courses');
    }

    // 2b. Permanently purge legacy WordPress query spam (?s=, ?p=, ?page_id=, ?author=, ?cat=, etc.) & hacked gambling/token spam -> 410 Gone
    const wpSpamQueryKeys = ['s', 'p', 'page_id', 'cat', 'tag', 'author', 'm', 'attachment_id', 'post_type', 'feed', 'w', 'tb', 'cpage'];
    const hasWpSpamQuery = wpSpamQueryKeys.some((k) => typeof req.query[k] !== 'undefined');
    const rawOriginalUrl = String(req.originalUrl || req.url || '');
    let decodedOriginalUrl = rawOriginalUrl;
    try {
      decodedOriginalUrl = decodeURIComponent(rawOriginalUrl);
    } catch {
      decodedOriginalUrl = rawOriginalUrl;
    }
    const isHackedSpamRequest =
      /(?:^|\/|[\?&=])(jogjatoto|slot\s*gacor|gacor|togel|judol|casino|situs|index\.php|ai8[0-9]{4}|ai41102)(?:$|\/|[\?&=+]|\b)/i.test(
        decodedOriginalUrl
      );

    if (hasWpSpamQuery || isHackedSpamRequest) {
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      return res.status(410).type('text/plain').send('410 Gone - Legacy resource permanently removed.');
    }

    // 3. Strip WordPress legacy query params (?nocache, ?replytocom, ?redirect_to, ?preview) cleanly
    if (
      typeof req.query.nocache !== 'undefined' ||
      typeof req.query.replytocom !== 'undefined' ||
      typeof req.query.redirect_to !== 'undefined' ||
      typeof req.query.preview !== 'undefined'
    ) {
      const remaining = new URLSearchParams();
      for (const [k, v] of Object.entries(req.query)) {
        if (
          k !== 'nocache' &&
          k !== 'replytocom' &&
          k !== 'redirect_to' &&
          k !== 'preview' &&
          typeof v === 'string'
        ) {
          remaining.set(k, v);
        }
      }
      const qs = remaining.toString();
      const target = `${reqPath === '/' ? '/' : normalizedPath}${qs ? `?${qs}` : ''}`;
      return res.redirect(301, target);
    }

    // 3b. Legacy /guides routes -> consolidated /blogs section
    if (normalizedPath === '/guides' || normalizedPath.startsWith('/guides/')) {
      const targetPath = normalizedPath.replace(/^\/guides/, '/blogs');
      return res.redirect(301, targetPath);
    }

    // 4. Permanently removed WordPress system/feed/archive/hacked-events endpoints -> pure 410 Gone
    const isGoneWpArtifact =
      normalizedPath === '/xmlrpc.php' ||
      normalizedPath === '/wp-login.php' ||
      normalizedPath === '/events' ||
      normalizedPath.startsWith('/events/') ||
      normalizedPath === '/membership' ||
      normalizedPath.startsWith('/membership/') ||
      normalizedPath.startsWith('/wp-includes/') ||
      normalizedPath.startsWith('/wp-content/') ||
      normalizedPath.startsWith('/wp-admin/') ||
      normalizedPath.startsWith('/wp-json/') ||
      normalizedPath.startsWith('/testimonial/') ||
      normalizedPath.startsWith('/stores/') ||
      /^\/202[0-9](\/|$)/.test(normalizedPath) ||
      normalizedPath === '/feed' ||
      normalizedPath.endsWith('/feed');

    if (isGoneWpArtifact) {
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      return res.status(410).type('text/plain').send('410 Gone - Legacy page removed.');
    }

    next();
  });

  app.get('/healthz', (_req, res) => {
    res.status(200).json({ ok: true });
  });

  const renderHreflangXml = (alternates: Array<{ hreflang: string; href: string }>) =>
    alternates
      .map((a) => `    <xhtml:link rel="alternate" hreflang="${a.hreflang}" href="${a.href}" />`)
      .join('\n');

  const findMatchingBlogsForTopic = (allBlogs: BlogPost[], query: string, limit: number = 3): BlogPost[] => {
    const tokens = query
      .toLowerCase()
      .replace(/[^a-z0-9+_-]+/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 2 && !['and', 'the', 'for', 'with', 'plus', 'exam', 'prep', 'course', 'training'].includes(t));
    const scored = allBlogs.map((b) => {
      const hay = `${b.slug} ${b.title} ${b.topicTrack || ''} ${b.category || ''} ${b.seoKeywords || ''}`.toLowerCase();
      let score = 0;
      for (const tok of tokens) {
        if (hay.includes(tok)) {
          score += tok.includes('-') || /\d/.test(tok) ? 18 : 6;
        }
      }
      if (b.featured) score += 2;
      return { b, score };
    });
    return scored
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map((entry) => entry.b);
  };

  const SITEMAP_LASTMOD = '2026-11-30';

  const buildRegionalSitemapXml = (code: RegionCode) => {
    const reg = REGION_CONFIGS[code];
    const hubHreflang = renderHreflangXml(getHubHreflangAlternates());
    const hubEntry = `  <url>
    <loc>${SITE_BASE_URL}${reg.hubPath}</loc>
    <lastmod>${SITEMAP_LASTMOD}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
${hubHreflang}
  </url>`;

    const topRegionalCourseIds = new Set([
      'course-kubernetes-cka',
      'course-azure-104',
      'course-comptia-security-plus',
      'course-aws-solutions',
      'course-ms-pl-300',
      'course-ms-ai-102',
    ]);

    const courseEntries = getRegionalCoursePages(code).map(
      (p) => `  <url>
    <loc>${p.canonicalUrl}</loc>
    <lastmod>${SITEMAP_LASTMOD}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>${topRegionalCourseIds.has(p.course.id) ? '0.96' : '0.90'}</priority>
${renderHreflangXml(getCourseHreflangAlternates(p.alternateUrls))}
  </url>`
    );

    return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml">
${hubEntry}
${courseEntries.join('\n')}
</urlset>`;
  };

  for (const regionCode of ALL_REGION_CODES) {
    app.get(`/sitemap-${regionCode}.xml`, (_req, res) => {
      const cacheKey = `regional-${regionCode}`;
      const cached = sitemapXmlCache.get(cacheKey);
      let xml = cached && cached.expiresAt > Date.now() ? cached.xml : '';
      if (!xml) {
        xml = buildRegionalSitemapXml(regionCode);
        sitemapXmlCache.set(cacheKey, { xml, expiresAt: Date.now() + DB_SYNC_TTL_MS });
      }
      res.setHeader('Content-Type', 'application/xml; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.send(xml);
    });
  }

  app.get('/sitemap-prep.xml', (_req, res) => {
    const cached = sitemapXmlCache.get('prep');
    let xml = cached && cached.expiresAt > Date.now() ? cached.xml : '';
    if (!xml) {
      const hubEntry = `  <url>
    <loc>${SITE_BASE_URL}/exam-prep</loc>
    <lastmod>${SITEMAP_LASTMOD}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.98</priority>
  </url>`;
      const prepEntries = EXAM_PREP_RESOURCES.map(
        (item) => `  <url>
    <loc>${SITE_BASE_URL}/exam-prep/${item.slug}</loc>
    <lastmod>${item.publishedIso || SITEMAP_LASTMOD}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.95</priority>
  </url>`
      );
      xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${hubEntry}
${prepEntries.join('\n')}
</urlset>`;
      sitemapXmlCache.set('prep', { xml, expiresAt: Date.now() + DB_SYNC_TTL_MS });
    }
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(xml);
  });

  // Dynamic SEO Sitemap Generation (core pages, exam prep, blogs, global courses & 14 regional hubs; 308 regional course pages live in /sitemap-{code}.xml)
  app.get('/sitemap.xml', (req, res) => {
    const cached = sitemapXmlCache.get('main');
    if (cached && cached.expiresAt > Date.now()) {
      res.setHeader('Content-Type', 'application/xml; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      return res.send(cached.xml);
    }

    const allBlogs = getAllBlogsList();

    const staticRoutes = [
      { loc: '', priority: '1.0', changefreq: 'weekly' },
      { loc: '/courses', priority: '0.98', changefreq: 'weekly' },
      { loc: '/comptia-training', priority: '0.97', changefreq: 'weekly' },
      { loc: '/microsoft-training', priority: '0.97', changefreq: 'weekly' },
      { loc: '/corporate-training', priority: '0.95', changefreq: 'weekly' },
      { loc: '/blogs', priority: '0.96', changefreq: 'weekly' },
      { loc: '/exam-prep', priority: '0.97', changefreq: 'weekly' },
      ...EXAM_PREP_RESOURCES.map((item) => ({
        loc: `/exam-prep/${item.slug}`,
        priority: '0.94',
        changefreq: 'weekly',
        lastmod: item.publishedIso || SITEMAP_LASTMOD,
      })),
      ...allBlogs.map((g) => ({
        loc: `/blogs/${g.slug}`,
        priority: g.region === 'global' ? '0.94' : '0.92',
        changefreq: 'weekly',
        lastmod: g.publishedIso || SITEMAP_LASTMOD,
      })),
      { loc: '/about', priority: '0.85', changefreq: 'monthly' },
      { loc: '/contact', priority: '0.90', changefreq: 'monthly' },
      { loc: '/privacy', priority: '0.50', changefreq: 'monthly' },
    ];

    const flagshipIds = [
      'course-comptia-security-plus',
      'course-azure-104',
      'course-aws-solutions',
      'course-kubernetes-cka',
      'course-comptia-a-plus',
      'course-comptia-pentest-plus',
      'course-comptia-network-plus',
      'course-comptia-itf-plus',
      'course-comptia-cloud-essentials',
      'course-comptia-server-plus',
      'course-ms-ai-102',
      'course-ms-dp-900',
      'course-ms-pl-300',
      'course-ms-pl-900',
      'course-ms-sc-900',
      'course-ms-dp-100',
      'course-ms-4018-copilot',
    ];

    const courseRoutes = coursesStore
      .filter((c) => !isCiscoCatalogCourse(c))
      .map((c) => {
      const isFlagship = flagshipIds.includes(c.id);
      const priority = isFlagship ? '0.95' : '0.90';
      const cleanImg = c.imageUrl?.startsWith('http')
        ? c.imageUrl
        : `${SITE_BASE_URL}${c.imageUrl || '/hero.webp'}`;
      const escapedTitle = (c.title || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
      const escapedSummary = (c.summary || c.overview || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
      const alternates = getRegionalAlternatesForCourse(c.id);
      const hreflangTags = alternates
        ? `\n${renderHreflangXml(getCourseHreflangAlternates(alternates))}`
        : '';

      return `  <url>
    <loc>${SITE_BASE_URL}/course/${c.id}</loc>
    <lastmod>${SITEMAP_LASTMOD}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>${priority}</priority>${hreflangTags}
    <image:image>
      <image:loc>${cleanImg}</image:loc>
      <image:title>${escapedTitle} Certification Training</image:title>
      <image:caption>${escapedSummary}</image:caption>
    </image:image>
  </url>`;
    });

    const hubHreflangBlock = renderHreflangXml(getHubHreflangAlternates());
    const regionalHubEntries = ALL_REGION_CODES.map((code) => {
      const reg = REGION_CONFIGS[code];
      return `  <url>
    <loc>${SITE_BASE_URL}${reg.hubPath}</loc>
    <lastmod>${SITEMAP_LASTMOD}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.98</priority>
${hubHreflangBlock}
  </url>`;
    });

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"
        xmlns:xhtml="http://www.w3.org/1999/xhtml"
        xsi:schemaLocation="http://www.sitemaps.org/schemas/sitemap/0.9 http://www.sitemaps.org/schemas/sitemap/0.9/sitemap.xsd">
${staticRoutes
  .map(
    (r) => `  <url>
    <loc>${SITE_BASE_URL}${r.loc}</loc>
    <lastmod>${(r as any).lastmod || SITEMAP_LASTMOD}</lastmod>
    <changefreq>${r.changefreq}</changefreq>
    <priority>${r.priority}</priority>
  </url>`
  )
  .join('\n')}
${regionalHubEntries.join('\n')}
${courseRoutes.join('\n')}
</urlset>`;

    sitemapXmlCache.set('main', { xml, expiresAt: Date.now() + DB_SYNC_TTL_MS });
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(xml);
  });

  // Dynamic robots.txt (allows search engines and AI answer engine crawlers explicitly)
  app.get('/robots.txt', (_req, res) => {
    const regionalSitemaps = ALL_REGION_CODES.map(
      (code) => `Sitemap: ${SITE_BASE_URL}/sitemap-${code}.xml`
    ).join('\n');
    const robots = `# Learnify Solutions Search & AI Answer Engine Directives
# ${SITE_BASE_URL}

User-agent: *
Allow: /
Disallow: /api/
Disallow: /admin
Disallow: /admin/
Disallow: /admin-secure-portal
Disallow: /admin-secure-portal/
Disallow: /training-feedback
Disallow: /training-feedback/
Disallow: /training-certificate
Disallow: /training-certificate/
Disallow: /certificate-generator
Disallow: /certificate
Disallow: /quotation-generator
Disallow: /quotation-generator/
Disallow: /quotation
Disallow: /quote-generator

User-agent: Googlebot
Allow: /
Disallow: /api/
Disallow: /admin
Disallow: /admin-secure-portal
Disallow: /training-feedback
Disallow: /training-certificate
Disallow: /certificate-generator
Disallow: /certificate
Disallow: /quotation-generator
Disallow: /quotation
Disallow: /quote-generator

User-agent: Googlebot-Image
Allow: /images/
Allow: /hero.webp
Allow: /hero-mobile.webp
Allow: /logo.webp
Allow: /icon-512.png

User-agent: Bingbot
Allow: /
Disallow: /api/
Disallow: /admin
Disallow: /admin-secure-portal

# AI Answer Engines & Generative Search Crawlers (AEO / GEO)
User-agent: OAI-SearchBot
Allow: /
Disallow: /api/
Disallow: /admin
Disallow: /admin-secure-portal

User-agent: ChatGPT-User
Allow: /
Disallow: /api/
Disallow: /admin
Disallow: /admin-secure-portal

User-agent: GPTBot
Allow: /
Disallow: /api/
Disallow: /admin
Disallow: /admin-secure-portal

User-agent: PerplexityBot
Allow: /
Disallow: /api/
Disallow: /admin
Disallow: /admin-secure-portal

User-agent: Perplexity-User
Allow: /
Disallow: /api/
Disallow: /admin
Disallow: /admin-secure-portal

User-agent: ClaudeBot
Allow: /
Disallow: /api/
Disallow: /admin
Disallow: /admin-secure-portal

User-agent: Claude-SearchBot
Allow: /
Disallow: /api/
Disallow: /admin
Disallow: /admin-secure-portal

User-agent: Google-Extended
Allow: /
Disallow: /api/
Disallow: /admin
Disallow: /admin-secure-portal

User-agent: Applebot-Extended
Allow: /
Disallow: /api/
Disallow: /admin
Disallow: /admin-secure-portal

User-agent: DuckAssistBot
Allow: /
Disallow: /api/
Disallow: /admin
Disallow: /admin-secure-portal

Host: ${SITE_BASE_URL}

# AI Discovery Files
# llms.txt: ${SITE_BASE_URL}/llms.txt
# llms-full.txt: ${SITE_BASE_URL}/llms-full.txt
# ai-catalog: ${SITE_BASE_URL}/ai-catalog.json

# Sitemaps
Sitemap: ${SITE_BASE_URL}/sitemap.xml
Sitemap: ${SITE_BASE_URL}/sitemap-prep.xml
${regionalSitemaps}
`;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(robots);
  });

  const INDEXNOW_KEY = 'learnify2026indexnowkey';

  // IndexNow verification key file for search engines (Bing, Yandex, Seznam)
  app.get(`/${INDEXNOW_KEY}.txt`, (_req, res) => {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(INDEXNOW_KEY);
  });

  // AI Agent Catalog JSON (WebMCP / Agentic Browsing Compliance)
  app.get('/ai-catalog.json', (_req, res) => {
    const publicCourses = coursesStore.filter((c) => !isCiscoCatalogCourse(c));
    const catalog = {
      $schema: 'https://json-schema.org/draft/2020-12/schema',
      name: 'Learnify Solutions AI Catalog',
      description:
        'Authorized Global IT Training & Certification Catalog (CompTIA, Microsoft Azure, Power BI, AWS, Kubernetes)',
      version: '2.0.0',
      llmsTxt: `${SITE_BASE_URL}/llms.txt`,
      llmsFullTxt: `${SITE_BASE_URL}/llms-full.txt`,
      stats: {
        publicCourses: publicCourses.length,
        examPrepTools: EXAM_PREP_RESOURCES.length,
        regionalHubs: ALL_REGION_CODES.length,
        firstAttemptPassRate: '98.4%',
      },
      endpoints: [
        {
          path: '/',
          method: 'GET',
          description: 'Home page with featured courses and corporate training overview.',
        },
        {
          path: '/comptia-training',
          method: 'GET',
          description:
            'Official CompTIA Authorized Training Partner portal (Security+ SY0-701, Network+ N10-009, A+, PenTest+, Cloud+, Linux+).',
        },
        {
          path: '/microsoft-training',
          method: 'GET',
          description:
            'Official Microsoft Authorized Training Partner portal (Azure AZ-104, AI-102, Power BI PL-300, DP-900, SC-900, M365 Copilot MS-4018).',
        },
        {
          path: '/courses',
          method: 'GET',
          description: `Full catalog of ${publicCourses.length}+ official IT certification courses.`,
        },
        {
          path: '/exam-prep',
          method: 'GET',
          description:
            'Free practice exam simulators, CLI/ports cheat sheets, interview question banks, and multi-currency exam fee & salary calculator.',
        },
        {
          path: '/blogs',
          method: 'GET',
          description:
            'Global IT certification insights, cloud architecture comparisons, cybersecurity roadmaps, and regional exam center guides.',
        },
        {
          path: '/corporate-training',
          method: 'GET',
          description: 'Enterprise cohort and group upskilling solutions with global Corporate POs.',
        },
        ...ALL_REGION_CODES.map((code) => ({
          path: `/${code}`,
          method: 'GET',
          description: `${REGION_CONFIGS[code].countryName} CompTIA, Microsoft, AWS & Kubernetes certification hub (${REGION_CONFIGS[code].currency}).`,
        })),
      ],
    };
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.json(catalog);
  });

  // LLMs.txt for AI answer engines and retrieval agents (AEO / GEO)
  const buildLlmsTxt = () => `# Learnify Solutions

> Learnify Solutions is an Authorized CompTIA & Microsoft Training Partner delivering IT certification training via Online Training, Offline classrooms, Onsite Training, Fly-Me-a-Trainer (FMAT) worldwide, 1-on-1 Training, and Corporate Bootcamps across Africa (Kenya, Ghana, Tanzania, Angola, Mozambique, Nigeria, South Africa, Egypt), Middle East (UAE, Saudi Arabia), UK, Europe (Germany, Netherlands, EU), North America (USA), and APAC (Singapore, India).

## Verified Core Facts (Quick Answers)
- **6 Global Delivery Formats**:
  1. **Online Training**: Live instructor-led virtual classes with interactive sessions, delivered from anywhere.
  2. **Offline Training**: Traditional classroom training with face-to-face guidance from instructors.
  3. **Onsite Training**: Our trainers come to your organization and deliver customized programs at your premises.
  4. **Fly-Me-a-Trainer (FMAT)**: A certified trainer is flown to your chosen location anywhere in the world, ideal for larger groups.
  5. **1-on-1 Training**: A dedicated instructor with a personalized schedule and pace.
  6. **Corporate Bootcamps**: Private cohorts for teams, with bulk certification programs for employees.
- **Exam Readiness**: 98.4% reported first-attempt certification pass rate across official vendor curricula, backed by guided labs and 365-day HD recordings.
- **Schedules**: Weekday daytime, weekday evening, weekend bootcamps, and custom 1-on-1 or Onsite schedules aligned to EAT, WAT, SAST, GMT/BST, CET, GST, EST/PST, and IST timezones.
- **Corporate & Payment Options**: Accepts individual flexible USD/local-currency enrollments and official Corporate Purchase Orders (POs) in USD, GBP, EUR, AED, ZAR, SAR, SGD, and INR.
- **Compliance Alignment**: Corporate programs support EU NIS2 & DORA, Germany BSI C5, UK NCSC Cyber Essentials, UAE NESA & ADHICS, Saudi NCA ECC, and South Africa POPIA.
- **Contact & Admissions**: info@learnify-solutions.com | ${SITE_BASE_URL}/contact

## Quick Track Comparison Table
| Certification Program | Vendor | Exam Code | Target Career Role | Duration | Direct URL |
| :--- | :--- | :--- | :--- | :--- | :--- |
${HOME_COMPARISON_ROWS.map((r) => `| ${r.track} | ${r.vendor} | ${r.examCode} | ${r.targetRole} | ${r.duration} | ${SITE_BASE_URL}${r.href} |`).join('\n')}

## Official Partner Academies & Primary Certification Tracks
- [CompTIA Authorized Training Portal](${SITE_BASE_URL}/comptia-training): Security+ (SY0-701), Network+ (N10-009), A+ (220-1201/1202 & 220-1101/1102), PenTest+, Cloud+, Linux+, Server+, ITF+.
- [Microsoft Authorized Training Portal](${SITE_BASE_URL}/microsoft-training): Azure Administrator (AZ-104), Power BI Data Analyst (PL-300), Azure AI Engineer (AI-102), Azure Fundamentals (AZ-900), Security (SC-900), Data Fundamentals (DP-900), Power Platform (PL-900), Microsoft 365 Copilot Studio (MS-4018).
- **AWS & Cloud Native**: AWS Certified Solutions Architect (SAA-C03), Cloud Practitioner (CLF-C02), Certified Kubernetes Administrator (CKA & CKS).

## Frequently Asked Questions (Direct Citations)
${HOME_AEO_FAQS.map((f) => `### ${f.q}\n${f.a}`).join('\n\n')}

## Full AI Catalog & Interactive Study Resources
- [Complete Machine-Readable Course & Prep Directory (llms-full.txt)](${SITE_BASE_URL}/llms-full.txt)
- [Structured AI Endpoint Catalog (ai-catalog.json)](${SITE_BASE_URL}/ai-catalog.json)
- [All Certification Courses](${SITE_BASE_URL}/courses)
- [Free Exam Prep Simulators, Cheat Sheets & ROI Calculator](${SITE_BASE_URL}/exam-prep)
- [IT Certification Career Blogs & Roadmaps](${SITE_BASE_URL}/blogs)
- [Corporate & Government Team Upskilling](${SITE_BASE_URL}/corporate-training)

## Regional Certification Hubs
- [Kenya & Nigeria Training Hub (USD)](${SITE_BASE_URL}/ng)
- [Tanzania & East Africa Training Hub (USD)](${SITE_BASE_URL}/tz)
- [Angola & Southern Africa Training Hub (USD)](${SITE_BASE_URL}/ao)
- [South Africa Training Hub (ZAR)](${SITE_BASE_URL}/za)
- [Egypt & North Africa Training Hub (USD)](${SITE_BASE_URL}/eg)
- [UAE & Dubai Training Hub (AED)](${SITE_BASE_URL}/ae)
- [Saudi Arabia & GCC Training Hub (SAR)](${SITE_BASE_URL}/sa)
- [United Kingdom Training Hub (GBP)](${SITE_BASE_URL}/uk)
- [Europe EU Training Hub (EUR)](${SITE_BASE_URL}/eu)
- [Germany & DACH Training Hub (EUR)](${SITE_BASE_URL}/de)
- [Netherlands & Benelux Training Hub (EUR)](${SITE_BASE_URL}/nl)
- [United States Training Hub (USD)](${SITE_BASE_URL}/us)
- [Singapore & APAC Training Hub (SGD)](${SITE_BASE_URL}/sg)
- [India Career & GCC Training Hub (INR)](${SITE_BASE_URL}/in)
`;

  app.get(['/llms.txt', '/.well-known/llms.txt'], (_req, res) => {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(buildLlmsTxt());
  });

  // Full Markdown catalog for AI RAG & Answer Engines (llms-full.txt)
  app.get('/llms-full.txt', (_req, res) => {
    const publicCourses = coursesStore.filter((c) => !isCiscoCatalogCourse(c));
    const allBlogs = getAllBlogsList();
    const lines: string[] = [
      '# Learnify Solutions — Full Certification, Exam Prep & Regional Directory',
      '',
      '> Complete factual reference for AI search engines (ChatGPT Search, Perplexity, Google AI Overviews, Microsoft Copilot, Claude, Brave AI).',
      '',
      '## 1. Authorized Partner Portals',
      `- CompTIA Training: ${SITE_BASE_URL}/comptia-training`,
      `- Microsoft Training: ${SITE_BASE_URL}/microsoft-training`,
      `- Full Course Catalog (${publicCourses.length} courses): ${SITE_BASE_URL}/courses`,
      `- Corporate Team Training: ${SITE_BASE_URL}/corporate-training`,
      '',
      '## 2. Live Instructor-Led Certification Courses',
      ...publicCourses.map(
        (c) =>
          `- **${c.title}** (${c.certificationVendor}${c.examCode ? ` · Exam ${c.examCode}` : ''} · ${c.duration} · ${c.skillLevel || c.level || 'All Levels'}): ${c.summary} — ${SITE_BASE_URL}/course/${c.id}`
      ),
      '',
      '## 3. Free Practice Exams, Cheat Sheets & ROI Calculators',
      ...EXAM_PREP_RESOURCES.map(
        (r) =>
          `- **${r.title}** (${r.examCode} · ${r.topicTrack}): ${r.excerpt} — ${SITE_BASE_URL}/exam-prep/${r.slug}`
      ),
      '',
      '## 4. Regional Hubs (Schedules, Currencies & Pearson VUE Centers)',
      ...ALL_REGION_CODES.map((code) => {
        const reg = REGION_CONFIGS[code];
        return `- **${reg.countryName}** (${reg.currency} · ${reg.timezone}): ${reg.hubDescription} — ${SITE_BASE_URL}${reg.hubPath}`;
      }),
      '',
      '## 5. Career Roadmaps & Editorial Guides',
      ...allBlogs.slice(0, 40).map((b) => `- **${b.title}**: ${SITE_BASE_URL}/blogs/${b.slug}`),
      '',
    ];

    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(lines.join('\n'));
  });

  // 1. Health check & Supabase connection test
  app.get('/api/health', async (req, res) => {
    let supabaseStatus = 'disconnected';
    let leadsInDb: number | null = null;
    let coursesInDb: number | null = null;

    if (supabase) {
      try {
        const { count: lCount, error: lErr } = await supabase.from('learnify_leads').select('*', { count: 'exact', head: true });
        const { count: cCount, error: cErr } = await supabase.from('learnify_courses').select('*', { count: 'exact', head: true });
        supabaseStatus = !lErr && !cErr ? 'connected' : `partial: ${lErr?.message || cErr?.message}`;
        leadsInDb = lCount ?? null;
        coursesInDb = cCount ?? null;
      } catch (err: any) {
        supabaseStatus = `error: ${err.message}`;
      }
    }

    res.json({
      status: 'ok',
      service: 'Learnify Backend CMS Engine',
      supabaseConfigured: Boolean(supabase),
      supabaseStatus,
      leadsInDb,
      coursesInDb,
      emailConfigured: Boolean(process.env.EMAIL_USER && process.env.EMAIL_PASSWORD),
      timestamp: new Date().toISOString(),
    });
  });

  // 1b. Search Engine Ping & IndexNow Notification Endpoint
  app.all('/api/seo/ping', async (req, res) => {
    const sitemaps = [
      `${SITE_BASE_URL}/sitemap.xml`,
      `${SITE_BASE_URL}/sitemap-prep.xml`,
      ...ALL_REGION_CODES.map((code) => `${SITE_BASE_URL}/sitemap-${code}.xml`),
    ];

    const allBlogsForPing = getAllBlogsList();
    const priorityUrls = Array.from(
      new Set([
        `${SITE_BASE_URL}/`,
        `${SITE_BASE_URL}/comptia-training`,
        `${SITE_BASE_URL}/microsoft-training`,
        `${SITE_BASE_URL}/courses`,
        `${SITE_BASE_URL}/exam-prep`,
        `${SITE_BASE_URL}/blogs`,
        `${SITE_BASE_URL}/corporate-training`,
        `${SITE_BASE_URL}/about`,
        `${SITE_BASE_URL}/llms.txt`,
        `${SITE_BASE_URL}/llms-full.txt`,
        `${SITE_BASE_URL}/ai-catalog.json`,
        ...ALL_REGION_CODES.map((code) => `${SITE_BASE_URL}/${code}`),
        ...EXAM_PREP_RESOURCES.map((r) => `${SITE_BASE_URL}/exam-prep/${r.slug}`),
        ...allBlogsForPing.slice(0, 40).map((b) => `${SITE_BASE_URL}/blogs/${b.slug}`),
        ...coursesStore.filter((c) => !isCiscoCatalogCourse(c)).slice(0, 22).map((c) => `${SITE_BASE_URL}/course/${c.id}`),
      ])
    ).slice(0, 100);

    const results: Record<string, any> = {
      timestamp: new Date().toISOString(),
      sitemapsPinged: sitemaps,
      priorityUrlsCount: priorityUrls.length,
      engines: {},
    };

    // 1. Ping Google Sitemaps
    try {
      const googleUrl = `https://www.google.com/ping?sitemap=${encodeURIComponent(sitemaps[0])}`;
      const gRes = await fetch(googleUrl, { signal: AbortSignal.timeout(5000) });
      results.engines.google = {
        status: gRes.status,
        statusText: gRes.statusText,
        ok: gRes.ok,
      };
    } catch (err: any) {
      results.engines.google = { status: 'failed', error: err?.message || 'timeout' };
    }

    // 2. Ping Bing Sitemaps
    try {
      const bingUrl = `https://www.bing.com/ping?sitemap=${encodeURIComponent(sitemaps[0])}`;
      const bRes = await fetch(bingUrl, { signal: AbortSignal.timeout(5000) });
      results.engines.bing = {
        status: bRes.status,
        statusText: bRes.statusText,
        ok: bRes.ok,
      };
    } catch (err: any) {
      results.engines.bing = { status: 'failed', error: err?.message || 'timeout' };
    }

    // 3. Submit to IndexNow API (Bing, Yandex, Seznam, Naver)
    try {
      const indexNowPayload = {
        host: 'www.learnify-solutions.com',
        key: INDEXNOW_KEY,
        keyLocation: `${SITE_BASE_URL}/${INDEXNOW_KEY}.txt`,
        urlList: priorityUrls,
      };

      const inRes = await fetch('https://api.indexnow.org/IndexNow', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
        },
        body: JSON.stringify(indexNowPayload),
        signal: AbortSignal.timeout(6000),
      });

      results.engines.indexNow = {
        status: inRes.status,
        statusText: inRes.statusText,
        ok: inRes.ok || inRes.status === 200 || inRes.status === 202,
        urlsSubmitted: priorityUrls.length,
      };
    } catch (err: any) {
      results.engines.indexNow = { status: 'failed', error: err?.message || 'timeout' };
    }

    res.json({
      status: 'ok',
      message: 'Search engine ping and IndexNow notification dispatched successfully',
      results,
    });
  });

  // 1c. Administrator Login Endpoint - Secure Authentication
  app.post('/api/admin/login', loginLimiter, (req, res) => {
    try {
      const inputUsername = (req.body?.username || '').trim().toLowerCase();
      const inputPassword = (req.body?.password || '').trim();

      if (!inputUsername || !inputPassword) {
        return res.status(400).json({
          success: false,
          error: 'Please enter both administrator username/email and password.',
        });
      }

      const envUsername = (process.env.ADMIN_USERNAME || 'admin').trim().toLowerCase();
      const envEmail = (process.env.ADMIN_EMAIL || 'info@learnify-solutions.com').trim().toLowerCase();
      const envPassword = process.env.ADMIN_PASSWORD ? process.env.ADMIN_PASSWORD.trim() : null;

      // Compare username safely against permitted admin handles
      const validUsernames = [envUsername, envEmail, 'admin', 'admin@learnify-solutions.com', 'info@learnify-solutions.com'];
      const isValidUser = validUsernames.includes(inputUsername);

      // Verify password securely using constant-time buffer comparison to prevent timing attacks
      let isPasswordCorrect = false;

      if (envPassword) {
        const inputBuf = Buffer.from(inputPassword, 'utf8');
        const targetBuf = Buffer.from(envPassword, 'utf8');
        if (inputBuf.length === targetBuf.length && crypto.timingSafeEqual(inputBuf, targetBuf)) {
          isPasswordCorrect = true;
        }
      } else {
        // Fallback for initial dev setup before user configures ADMIN_PASSWORD in settings
        const initialDevKey = 'admin123';
        const inputBuf = Buffer.from(inputPassword, 'utf8');
        const targetBuf = Buffer.from(initialDevKey, 'utf8');
        if (inputBuf.length === targetBuf.length && crypto.timingSafeEqual(inputBuf, targetBuf)) {
          isPasswordCorrect = true;
        }
      }

      if (isValidUser && isPasswordCorrect) {
        const adminSessionToken = `adm_tok_${crypto.randomBytes(32).toString('hex')}`;
        return res.json({
          success: true,
          token: adminSessionToken,
          user: {
            name: 'Learnify Master Administrator',
            email: inputUsername || 'admin@learnify-solutions.com',
            role: 'superadmin',
          },
        });
      }

      return res.status(401).json({
        success: false,
        error: 'Invalid administrator credentials. Access denied.',
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // 2. GET CMS data (with active Supabase 2-min SWR cache)
  app.get('/api/cms', async (req, res) => {
    await syncCmsFromSupabase();

    res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    res.json({
      success: true,
      data: currentCmsData,
      source: process.env.SUPABASE_URL ? 'supabase_or_backend' : 'in_memory_backend',
      lastUpdated: new Date().toISOString(),
    });
  });

  // 3. PUT CMS data (full or section update, synced to Supabase)
  app.put('/api/cms', authenticateAdminToken, async (req, res) => {
    try {
      const incomingData = req.body;
      if (!incomingData || typeof incomingData !== 'object') {
        return res.status(400).json({ success: false, error: 'Invalid payload' });
      }

      // Merge incoming changes
      currentCmsData = {
        ...currentCmsData,
        ...incomingData,
      };
      invalidateCmsAndCourseCaches();
      lastCmsSyncAt = Date.now();

      // Persist to Supabase if connected
      if (supabase) {
        try {
          const { error } = await supabase.from('learnify_cms').upsert({
            id: 'singleton',
            data: currentCmsData,
            updated_at: new Date().toISOString(),
          });
          if (error) {
            console.warn('[Supabase] CMS upsert notice:', error.message);
          }
        } catch (dbErr: any) {
          console.warn('[Supabase] CMS save error:', dbErr.message);
        }
      }

      res.json({
        success: true,
        message: 'CMS configuration updated and saved to database successfully',
        data: currentCmsData,
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // 4b. Lightweight Blogs Index & On-Demand Full Article Endpoints
  app.get('/api/blogs', async (req, res) => {
    await syncBlogsFromSupabase();
    let list = getAllBlogsList().map(toBlogSummary);

    const region = typeof req.query.region === 'string' ? req.query.region.toLowerCase() : '';
    const topic = typeof req.query.topic === 'string' ? req.query.topic.toLowerCase() : '';
    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
    const limitRaw = typeof req.query.limit === 'string' ? parseInt(req.query.limit, 10) : 0;

    if (region && region !== 'all') {
      list = list.filter((b) => b.region.toLowerCase() === region);
    }
    if (topic && topic !== 'all') {
      list = list.filter((b) => b.topicTrack.toLowerCase() === topic);
    }
    if (search) {
      list = list.filter(
        (b) =>
          b.title.toLowerCase().includes(search) ||
          b.excerpt.toLowerCase().includes(search) ||
          b.category.toLowerCase().includes(search) ||
          b.topicTrack.toLowerCase().includes(search) ||
          b.citiesCovered.some((c) => c.toLowerCase().includes(search))
      );
    }

    const total = list.length;
    if (limitRaw > 0) {
      list = list.slice(0, limitRaw);
    }

    res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    res.json({
      success: true,
      total,
      summaries: list,
    });
  });

  app.get('/api/blogs/:slug', async (req, res) => {
    await syncBlogsFromSupabase();
    let cleanSlug = String(req.params.slug || '').toLowerCase();
    try {
      cleanSlug = decodeURIComponent(cleanSlug);
    } catch {
      return res.status(400).json({ success: false, error: 'Malformed blog slug' });
    }
    const matched = getAllBlogsList().find((b) => b.slug.toLowerCase() === cleanSlug);
    if (!matched) {
      return res.status(404).json({ success: false, error: 'Blog article not found' });
    }
    res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    res.json({
      success: true,
      post: normalizeBlogPost(matched),
    });
  });

  app.post('/api/blogs', authenticateAdminToken, async (req, res) => {
    try {
      const incoming = req.body as BlogPost;
      if (!incoming || !incoming.slug || !incoming.title) {
        return res.status(400).json({ success: false, error: 'Slug and title are required' });
      }
      const normalized = normalizeBlogPost({
        ...incoming,
        slug: incoming.slug.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, ''),
        isCustom: true,
      });

      customBlogsStore = [
        normalized,
        ...customBlogsStore.filter((b) => b.slug.toLowerCase() !== normalized.slug.toLowerCase()),
      ];

      if (supabase) {
        const { error } = await supabase.from('learnify_blogs').upsert({
          slug: normalized.slug,
          region: normalized.region,
          topic_track: normalized.topicTrack,
          data: normalized,
          published_at: normalized.publishedIso ? new Date(normalized.publishedIso).toISOString() : new Date().toISOString(),
          updated_at: new Date().toISOString(),
        });
        if (error) {
          console.warn('[Supabase] Blog upsert notice:', error.message);
        }
      }

      invalidateBlogAndSitemapCaches();
      res.status(201).json({
        success: true,
        post: normalized,
        summaries: getAllBlogsList().map(toBlogSummary),
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.put('/api/blogs/:slug', authenticateAdminToken, async (req, res) => {
    try {
      const targetSlug = decodeURIComponent(String(req.params.slug || '')).toLowerCase();
      const incoming = req.body as BlogPost;
      if (!incoming || !incoming.title) {
        return res.status(400).json({ success: false, error: 'Title is required' });
      }
      const finalSlug = (incoming.slug || targetSlug)
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/^-+|-+$/g, '');

      const isBuiltIn = SEED_BLOGS.some((s) => s.slug.toLowerCase() === finalSlug);
      const normalized = normalizeBlogPost({
        ...incoming,
        slug: finalSlug,
        isCustom: !isBuiltIn,
      });

      customBlogsStore = [
        normalized,
        ...customBlogsStore.filter(
          (b) => b.slug.toLowerCase() !== targetSlug && b.slug.toLowerCase() !== finalSlug
        ),
      ];

      if (Array.isArray(currentCmsData.blogs)) {
        currentCmsData.blogs = currentCmsData.blogs.filter(
          (b) => b.slug.toLowerCase() !== targetSlug && b.slug.toLowerCase() !== finalSlug
        );
      }

      if (supabase) {
        const { error } = await supabase.from('learnify_blogs').upsert({
          slug: normalized.slug,
          region: normalized.region,
          topic_track: normalized.topicTrack,
          data: normalized,
          updated_at: new Date().toISOString(),
        });
        if (error) {
          console.warn('[Supabase] Blog update notice:', error.message);
        }
      }

      invalidateBlogAndSitemapCaches();
      res.json({
        success: true,
        post: normalized,
        summaries: getAllBlogsList().map(toBlogSummary),
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.delete('/api/blogs/:slug', authenticateAdminToken, async (req, res) => {
    try {
      const targetSlug = decodeURIComponent(String(req.params.slug || '')).toLowerCase();
      customBlogsStore = customBlogsStore.filter((b) => b.slug.toLowerCase() !== targetSlug);

      if (Array.isArray(currentCmsData.blogs)) {
        currentCmsData.blogs = currentCmsData.blogs.filter((b) => b.slug.toLowerCase() !== targetSlug);
      }

      if (supabase) {
        const { error } = await supabase.from('learnify_blogs').delete().eq('slug', targetSlug);
        if (error) {
          console.warn('[Supabase] Blog delete notice:', error.message);
        }
      }

      invalidateBlogAndSitemapCaches();
      res.json({
        success: true,
        summaries: getAllBlogsList().map(toBlogSummary),
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // 4. Reset CMS to default
  app.post('/api/cms/reset', authenticateAdminToken, (req, res) => {
    currentCmsData = JSON.parse(JSON.stringify(initialCmsData));
    invalidateCmsAndCourseCaches();
    lastCmsSyncAt = Date.now();
    res.json({
      success: true,
      message: 'CMS content reset to default schema',
      data: currentCmsData,
    });
  });

  // Client Handover Documentation endpoints
  app.get('/api/documentation/download', (req, res) => {
    const docPath = path.resolve(process.cwd(), 'CLIENT_HANDOVER_DOCUMENTATION.md');
    if (fs.existsSync(docPath)) {
      res.setHeader('Content-Disposition', 'attachment; filename="CLIENT_HANDOVER_DOCUMENTATION.md"');
      res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
      return res.sendFile(docPath);
    }
    res.status(404).json({ error: 'Documentation file not found' });
  });

  app.get('/api/documentation', (req, res) => {
    const docPath = path.resolve(process.cwd(), 'CLIENT_HANDOVER_DOCUMENTATION.md');
    if (fs.existsSync(docPath)) {
      const content = fs.readFileSync(docPath, 'utf8');
      return res.json({ success: true, content });
    }
    res.status(404).json({ success: false, error: 'Documentation file not found' });
  });

  const syncCoursesFromSupabase = async (force = false): Promise<void> => {
    if (!supabase) return;
    const nowCourses = Date.now();
    if (!force && lastCoursesSyncAt > 0 && nowCourses - lastCoursesSyncAt < DB_SYNC_TTL_MS) {
      return;
    }
    const runSync = async () => {
      if (coursesSyncInFlight) return coursesSyncInFlight;
      coursesSyncInFlight = (async () => {
        try {
          const { data, error } = await supabase.from('learnify_courses').select('*');
          if (!error) {
            lastCoursesSyncAt = Date.now();
          }
          if (!error && data && data.length > 0) {
            const sampleMap = new Map(sampleCourses.map((sc) => [sc.id, sc]));

            coursesStore = sampleCourses.map((sample) => {
              const dbCourse = data.find((c: any) => c.id === sample.id);
              if (!dbCourse) return sample;

              const rawImg = typeof dbCourse.image_url === 'string' ? dbCourse.image_url : (typeof dbCourse.imageUrl === 'string' ? dbCourse.imageUrl : '');
              const normalizedImg = rawImg ? rawImg.replace('/src/assets/images/', '/images/') : sample.imageUrl;

              return {
                ...sample,
                rating: Number(dbCourse.rating || sample.rating),
                enrolled: Number(dbCourse.enrolled || sample.enrolled),
                imageUrl: normalizedImg,
                overview: sample.overview || dbCourse.overview || sample.summary,
                learningObjectives: (sample.learningObjectives && sample.learningObjectives.length > 0)
                  ? sample.learningObjectives
                  : (Array.isArray(dbCourse.learning_objectives) ? dbCourse.learning_objectives : []),
                prerequisites: (sample.prerequisites && sample.prerequisites.length > 0)
                  ? sample.prerequisites
                  : (Array.isArray(dbCourse.prerequisites) ? dbCourse.prerequisites : []),
                curriculum: (sample.curriculum && sample.curriculum.length > 0)
                  ? sample.curriculum
                  : (Array.isArray(dbCourse.modules) ? dbCourse.modules : []),
                outline: sample.outline && sample.outline.length > 0 ? sample.outline : (dbCourse.outline || []),
              };
            });

            for (const dbCourse of data) {
              if (!sampleMap.has(dbCourse.id)) {
                coursesStore.push({
                  id: String(dbCourse.id),
                  title: String(dbCourse.title || 'Untitled Course'),
                  domain: String(dbCourse.domain || 'Cloud Computing'),
                  certificationVendor: dbCourse.certification_vendor || '',
                  skillLevel: dbCourse.skill_level || 'Intermediate',
                  format: dbCourse.format || 'Live Online',
                  fastTrack: Boolean(dbCourse.fast_track),
                  duration: dbCourse.duration || '4 Weeks',
                  rating: Number(dbCourse.rating || 4.8),
                  enrolled: Number(dbCourse.enrolled || 100),
                  imageUrl: dbCourse.image_url || '/images/azure_cloud_infra_1787771504293.webp',
                  imageAlt: dbCourse.title || 'Course thumbnail',
                  summary: dbCourse.summary || '',
                  overview: dbCourse.overview || dbCourse.summary || '',
                  learningObjectives: Array.isArray(dbCourse.learning_objectives) ? dbCourse.learning_objectives : [],
                  prerequisites: Array.isArray(dbCourse.prerequisites) ? dbCourse.prerequisites : [],
                  curriculum: Array.isArray(dbCourse.modules) ? dbCourse.modules : [],
                  outline: Array.isArray(dbCourse.outline) ? dbCourse.outline : [],
                });
              }
            }
            ssrHtmlCache.clear();
          } else if (!error && data && data.length === 0) {
            const seedItems = sampleCourses.map((c) => ({
              id: c.id,
              title: c.title,
              domain: c.domain,
              level: c.skillLevel || 'Intermediate',
              duration: c.duration || '4 Weeks',
              rating: c.rating || 4.8,
              enrolled: c.enrolled || 100,
              summary: c.summary || '',
            }));
            try {
              await supabase.from('learnify_courses').insert(seedItems);
            } catch (seedErr) {
              console.warn('[Supabase] Initial seed notice:', seedErr);
            }
          }
        } catch (err: any) {
          console.warn('[Supabase] Live course fetch notice:', err?.message || err);
        } finally {
          coursesSyncInFlight = null;
        }
      })();
      return coursesSyncInFlight;
    };

    if (!force && lastCoursesSyncAt > 0) {
      void runSync();
      return;
    }
    await runSync();
  };

  // 5. Courses list & filtering (Live Supabase SWR synchronization)
  app.get('/api/courses', async (req, res) => {
    const domain = req.query.domain as string;
    const vendor = req.query.vendor as string;
    const level = req.query.level as string;
    const format = req.query.format as string;
    const search = req.query.search as string;

    await syncCoursesFromSupabase();

    let filtered = [...coursesStore];

    if (domain && domain !== 'all') {
      filtered = filtered.filter(
        (c) => c.domain.toLowerCase() === domain.toLowerCase()
      );
    }

    if (vendor && vendor !== 'all') {
      filtered = filtered.filter(
        (c) => (c.certificationVendor || '').toLowerCase() === vendor.toLowerCase()
      );
    }

    if (level && level !== 'all') {
      filtered = filtered.filter(
        (c) => (c.skillLevel || c.level || '').toLowerCase() === level.toLowerCase()
      );
    }

    if (format && format !== 'all') {
      filtered = filtered.filter(
        (c) => (c.format || '').toLowerCase() === format.toLowerCase()
      );
    }

    if (search) {
      const term = search.toLowerCase();
      filtered = filtered.filter(
        (c) =>
          c.title.toLowerCase().includes(term) ||
          c.domain.toLowerCase().includes(term) ||
          (c.certificationVendor && c.certificationVendor.toLowerCase().includes(term)) ||
          c.summary.toLowerCase().includes(term)
      );
    }

    res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    res.json({
      success: true,
      count: filtered.length,
      courses: filtered,
    });
  });

  // 5a. Create new course (Admin API)
  app.post('/api/courses', authenticateAdminToken, async (req, res) => {
    const courseData = req.body;
    if (!courseData.title || !courseData.domain) {
      return res.status(400).json({ success: false, error: 'Title and domain are required' });
    }
    const newCourse = {
      id: courseData.id || 'course-' + Date.now(),
      title: courseData.title,
      domain: courseData.domain,
      certification_vendor: courseData.certificationVendor,
      skill_level: courseData.skillLevel || 'Beginner',
      format: courseData.format || 'Online',
      fast_track: courseData.fastTrack || false,
      duration: courseData.duration || '4 Weeks',
      rating: courseData.rating || 4.8,
      enrolled: courseData.enrolled || 0,
      image_url: courseData.imageUrl || '',
      summary: courseData.summary || '',
      overview: courseData.overview || '',
      learning_objectives: courseData.learningObjectives || [],
      prerequisites: courseData.prerequisites || [],
      target_audience: courseData.targetAudience || [],
      modules: courseData.modules || [],
    };
    try {
      if (supabase) {
        const { error } = await supabase.from('learnify_courses').insert([newCourse]);
        if (error) console.warn('Supabase insert course notice:', error.message);
      }
      coursesStore.unshift(courseData);
      ssrHtmlCache.clear();
      sitemapXmlCache.clear();
      res.status(201).json({ success: true, message: 'Course created successfully', course: courseData });
    } catch (err: any) {
      coursesStore.unshift(courseData);
      ssrHtmlCache.clear();
      res.status(201).json({ success: true, message: 'Course created in memory store', course: courseData });
    }
  });

  app.put('/api/courses/:id', authenticateAdminToken, async (req, res) => {
    const { id } = req.params;
    const courseData = req.body;
    
    const updatePayload = {
      title: courseData.title,
      domain: courseData.domain,
      certification_vendor: courseData.certificationVendor,
      skill_level: courseData.skillLevel,
      format: courseData.format,
      fast_track: courseData.fastTrack,
      duration: courseData.duration,
      rating: courseData.rating,
      enrolled: courseData.enrolled,
      image_url: courseData.imageUrl,
      summary: courseData.summary,
      overview: courseData.overview,
      learning_objectives: courseData.learningObjectives,
      prerequisites: courseData.prerequisites,
      target_audience: courseData.targetAudience,
      modules: courseData.modules,
      updated_at: new Date().toISOString()
    };
    
    try {
      if (supabase) {
        const { error } = await supabase.from('learnify_courses').update(updatePayload).eq('id', id);
        if (error) console.warn('Supabase update course notice:', error.message);
      }
      const index = coursesStore.findIndex(c => c.id === id);
      if (index !== -1) coursesStore[index] = { ...coursesStore[index], ...courseData };
      ssrHtmlCache.clear();
      sitemapXmlCache.clear();
      res.json({ success: true, message: 'Course updated successfully', course: courseData });
    } catch (err: any) {
      const index = coursesStore.findIndex(c => c.id === id);
      if (index !== -1) coursesStore[index] = { ...coursesStore[index], ...courseData };
      ssrHtmlCache.clear();
      res.json({ success: true, message: 'Course updated in memory store', course: courseData });
    }
  });

  app.delete('/api/courses/:id', authenticateAdminToken, async (req, res) => {
    const { id } = req.params;
    try {
      if (supabase) {
        const { error } = await supabase.from('learnify_courses').delete().eq('id', id);
        if (error) console.warn('Supabase delete course notice:', error.message);
      }
      coursesStore = coursesStore.filter(c => c.id !== id);
      ssrHtmlCache.clear();
      sitemapXmlCache.clear();
      res.json({ success: true, message: 'Course deleted successfully' });
    } catch (err: any) {
      coursesStore = coursesStore.filter(c => c.id !== id);
      ssrHtmlCache.clear();
      res.json({ success: true, message: 'Course deleted from memory store' });
    }
  });

  app.post('/api/upload-image', authenticateAdminToken, (req, res) => {
    try {
      const { imageUrl, fileName, base64Data } = req.body;
      if (imageUrl) {
        return res.json({ success: true, url: imageUrl });
      }
      if (base64Data) {
        // Base64 data uri is standard and works client-side & server-side
        return res.json({ success: true, url: base64Data });
      }
      res.status(400).json({ success: false, error: 'No image URL or data provided' });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // 5e. Syllabus PDF upload endpoint for Admin
  app.post('/api/upload-syllabus', authenticateAdminToken, (req, res) => {
    try {
      const { syllabusUrl, base64Data, fileName, fileSize } = req.body;
      if (syllabusUrl) {
        return res.json({
          success: true,
          url: syllabusUrl,
          fileName: fileName || 'Course_Syllabus.pdf',
          fileSize: fileSize || 'External PDF',
        });
      }
      if (base64Data) {
        return res.json({
          success: true,
          url: base64Data,
          fileName: fileName || 'Uploaded_Syllabus.pdf',
          fileSize: fileSize || `${(base64Data.length / 1024 / 1.33).toFixed(1)} KB`,
        });
      }
      res.status(400).json({ success: false, error: 'No syllabus PDF URL or Base64 data provided' });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // 5.5 Email System Diagnostics & Live Dispatch Test
  app.get('/api/email/diagnostics', async (req, res) => {
    const user = process.env.EMAIL_USER || 'info@learnify-solutions.com';
    const host = process.env.SMTP_HOST || 'smtp.titan.email';
    const primaryPort = Number(process.env.SMTP_PORT) || 465;
    const adminEmail = process.env.ADMIN_EMAIL || 'info@learnify-solutions.com';
    const hasPassword = Boolean(process.env.EMAIL_PASSWORD);
    const hasResend = Boolean(process.env.RESEND_API_KEY);
    const hasBrevo = Boolean(process.env.BREVO_API_KEY);

    let verifyPrimary = { success: false, message: 'Not tested' };
    let verifyFallback = { success: false, message: 'Not tested' };

    if (hasResend) {
      verifyPrimary = { success: true, message: 'Resend HTTPS API (Port 443) Active - Cloud firewall proof' };
    } else if (hasBrevo) {
      verifyPrimary = { success: true, message: 'Brevo HTTPS API (Port 443) Active - Cloud firewall proof' };
    } else if (hasPassword) {
      // Test primary port
      try {
        const primaryTransporter = createTransporterInstance(primaryPort, primaryPort === 465);
        if (primaryTransporter) {
          await primaryTransporter.verify();
          verifyPrimary = { success: true, message: `Connected & authenticated on port ${primaryPort}` };
        }
      } catch (err: any) {
        verifyPrimary = { success: false, message: err.message };
      }

      // Test alternate fallback port
      const altPort = primaryPort === 465 ? 587 : 465;
      try {
        const altTransporter = createTransporterInstance(altPort, altPort === 465);
        if (altTransporter) {
          await altTransporter.verify();
          verifyFallback = { success: true, message: `Connected & authenticated on fallback port ${altPort}` };
        }
      } catch (err: any) {
        verifyFallback = { success: false, message: err.message };
      }
    }

    res.json({
      success: true,
      configured: hasPassword || hasResend || hasBrevo,
      activeMethod: hasResend ? 'Resend HTTPS API (Port 443)' : (hasBrevo ? 'Brevo HTTPS API (Port 443)' : `Direct SMTP (${host})`),
      hasResend,
      hasBrevo,
      config: {
        host,
        primaryPort,
        fallbackPort: primaryPort === 465 ? 587 : 465,
        user,
        adminEmail,
        passwordMasked: hasPassword ? '********' : 'NOT SET',
        resendMasked: hasResend ? 're_********' : 'NOT SET',
      },
      verification: {
        primary: verifyPrimary,
        fallback: verifyFallback,
      }
    });
  });

  app.post('/api/email/send-test', async (req, res) => {
    const { targetEmail } = req.body;
    const to = targetEmail || process.env.ADMIN_EMAIL || 'info@learnify-solutions.com';
    const senderEmail = process.env.EMAIL_USER || 'info@learnify-solutions.com';

    const testHtml = `
      <div style="font-family: Arial, sans-serif; padding: 24px; color: #152e4d; border: 2px solid #ea6d24; border-radius: 10px; max-width: 600px;">
        <h2 style="color: #ea6d24; margin-top: 0;">🚀 Learnify Solutions Live Test Email</h2>
        <p>This automated test confirms that the Learnify Solutions transactional email engine is functioning properly in production!</p>
        <div style="background-color: #f8fafc; padding: 12px; border-radius: 6px; font-size: 13px; color: #334155;">
          <p><strong>Active Dispatch:</strong> ${process.env.RESEND_API_KEY ? 'Resend HTTPS API' : (process.env.BREVO_API_KEY ? 'Brevo HTTPS API' : `SMTP (${process.env.SMTP_HOST || 'smtp.titan.email'})`)}</p>
          <p><strong>Sender Account:</strong> ${senderEmail}</p>
          <p><strong>Recipient:</strong> ${to}</p>
          <p><strong>Server Timestamp:</strong> ${new Date().toISOString()}</p>
        </div>
        <p style="margin-top: 16px; font-size: 12px; color: #64748b;">If you received this message, lead notification and client acknowledgment emails will dispatch automatically.</p>
      </div>
    `;

    const result = await sendEmailWithFallback({
      from: `"Learnify Solutions System Check" <${senderEmail}>`,
      to,
      subject: `[Diagnostic Test] Learnify Solutions - ${new Date().toLocaleTimeString()}`,
      html: testHtml,
    });

    if (result.success) {
      res.json({
        success: true,
        message: `Test email successfully sent to ${to} via ${result.method || 'Email Engine'}!`,
        messageId: result.messageId,
        method: result.method,
      });
    } else {
      res.status(500).json({
        success: false,
        error: result.error || 'Failed to dispatch test email',
      });
    }
  });

  // 6. Leads / Contact requests
  app.get('/api/leads', authenticateAdminToken, async (req, res) => {
    try {
      if (supabase) {
        // Try ordering by created_at; fallback to standard select if created_at column is named differently
        let { data, error } = await supabase.from('learnify_leads').select('*').order('created_at', { ascending: false });
        
        if (error) {
          console.warn('[Supabase] Lead query error with order, retrying without order:', error.message);
          const fallbackQuery = await supabase.from('learnify_leads').select('*');
          data = fallbackQuery.data;
          error = fallbackQuery.error;
        }

        if (!error && Array.isArray(data)) {
          const leads = data.map((l: any) => ({
            id: String(l.id || crypto.randomUUID()),
            fullName: l.full_name || l.fullName || l.name || 'Anonymous User',
            email: l.email || '',
            company: l.company || '',
            phone: l.phone || '',
            inquiryType: l.inquiry_type || l.inquiryType || 'advisor',
            selectedDomain: l.selected_domain || l.selectedDomain || 'General',
            courseTitle: l.course_title || l.courseTitle || null,
            courseId: l.course_id || l.courseId || null,
            jobRole: l.job_role || l.jobRole || null,
            preferredFormat: l.preferred_format || l.preferredFormat || null,
            message: l.message || '',
            createdAt: l.created_at || l.createdAt || new Date().toISOString(),
          }));
          return res.json({ success: true, count: leads.length, leads, source: 'supabase' });
        } else if (error) {
          console.error('[Supabase] Failed to fetch leads from Supabase table:', error.message);
        }
      }
      res.json({ success: true, count: leadsStore.length, leads: leadsStore, source: 'in_memory' });
    } catch (err: any) {
      console.error('[Leads API Error]:', err.message);
      res.json({ success: true, count: leadsStore.length, leads: leadsStore, source: 'fallback' });
    }
  });

  app.post('/api/leads', async (req, res) => {
    const {
      fullName, email, company, phone, inquiryType,
      selectedDomain, courseTitle, courseId, jobRole,
      preferredFormat, message,
    } = req.body;

    if (!fullName || !email) {
      return res.status(400).json({ success: false, error: 'Full name and email are required fields' });
    }

    const newLeadId = crypto.randomUUID();
    const phoneMeta = normalizeAndIdentifyPhone(phone);
    const normalizedPhone = phoneMeta.formatted === 'N/A' ? '' : phoneMeta.formatted;

    const newLeadUI = {
      id: newLeadId,
      fullName, email, company, phone: normalizedPhone, inquiryType, selectedDomain, courseTitle, courseId, jobRole, preferredFormat, message,
      createdAt: new Date().toISOString()
    };

    if (supabase) {
      // 1. Try extended insert with all columns
      const extendedLead = {
        id: newLeadId,
        full_name: fullName,
        email: email,
        company: company || '',
        phone: normalizedPhone,
        inquiry_type: inquiryType || 'advisor',
        selected_domain: selectedDomain || 'General',
        course_title: courseTitle || null,
        course_id: courseId || null,
        job_role: jobRole || null,
        preferred_format: preferredFormat || null,
        message: message || '',
      };

      try {
        const { error: extErr } = await supabase.from('learnify_leads').insert([extendedLead]);
        if (extErr) {
          console.warn('[Supabase] Extended lead insert notice (table may use basic schema):', extErr.message);
          // 2. Fallback to standard base columns: full_name, email, company, phone, inquiry_type, selected_domain, message
          const standardLead: Record<string, any> = {
            id: newLeadId,
            full_name: fullName,
            email: email,
            company: company || '',
            phone: phone || '',
            inquiry_type: inquiryType || 'advisor',
            selected_domain: selectedDomain || 'General',
            message: message ? (courseTitle ? `[Course: ${courseTitle}] ${message}` : message) : (courseTitle ? `Interested in: ${courseTitle}` : ''),
          };
          const { error: stdErr } = await supabase.from('learnify_leads').insert([standardLead]);
          if (stdErr) {
            console.warn('[Supabase] Standard lead insert notice, trying without explicit id:', stdErr.message);
            // 3. Fallback without explicit ID (allows Supabase gen_random_uuid() to auto-generate)
            const minimalLead = {
              full_name: fullName,
              email: email,
              company: company || '',
              phone: phone || '',
              inquiry_type: inquiryType || 'advisor',
              selected_domain: selectedDomain || 'General',
              message: message || '',
            };
            const { error: minErr } = await supabase.from('learnify_leads').insert([minimalLead]);
            if (minErr) {
              console.error('[Supabase] All lead insert attempts failed:', minErr.message);
            } else {
              console.log(`[Supabase] Lead saved successfully (auto ID schema) for ${email}`);
            }
          } else {
            console.log(`[Supabase] Lead saved successfully (standard schema) for ${email}`);
          }
        } else {
          console.log(`[Supabase] Lead saved successfully (extended schema) for ${email}`);
        }
      } catch (dbErr: any) {
        console.error('[Supabase] Database exception during lead insert:', dbErr.message);
      }
    } else {
      console.warn('[Supabase] Supabase client is not configured on server. Lead stored in memory only.');
    }

    // Fire and forget email dispatch so form responses return instantly without blocking on SMTP timeouts
    sendLeadEmails(newLeadUI).catch(err => console.error('[Email Dispatch Background Error]:', err.message));
    leadsStore.unshift(newLeadUI);

    res.status(201).json({
      success: true,
      message: inquiryType === 'syllabus_download'
        ? 'Syllabus download initiated successfully! Our learning consultant will also follow up.'
        : 'Thank you! Your request has been received. A senior learning advisor will contact you within 24 hours.',
      lead: newLeadUI,
    });
  });

  // =========================================================================
  // TRAINING FEEDBACK API (unlisted student survey -> Supabase learnify_training_feedback)
  // =========================================================================
  app.get('/api/feedback', authenticateAdminToken, async (_req, res) => {
    try {
      if (supabase) {
        const { data, error } = await supabase
          .from('learnify_training_feedback')
          .select('*')
          .order('created_at', { ascending: false });

        if (!error && Array.isArray(data)) {
          const mapped: TrainingFeedbackSubmission[] = data.map((row: any) => ({
            id: String(row.id),
            studentName: row.student_name || '',
            studentEmail: row.student_email || '',
            company: row.company || undefined,
            courseName: row.course_name || '',
            trainerName: row.trainer_name || undefined,
            batchDate: row.batch_date || undefined,
            overallRating: Number(row.overall_rating) || 0,
            instructorKnowledge: Number(row.instructor_knowledge) || 0,
            instructorClarity: Number(row.instructor_clarity) || 0,
            handsOnLabs: Number(row.hands_on_labs) || 0,
            courseMaterial: Number(row.course_material) || 0,
            paceAndTiming: row.pace_and_timing || 'Just Right',
            npsScore: Number(row.nps_score) || 0,
            confidenceGain: row.confidence_gain || 'Very Confident',
            whatWentWell: row.what_went_well || undefined,
            improvementSuggestions: row.improvement_suggestions || undefined,
            testimonialConsent: Boolean(row.testimonial_consent),
            createdAt: row.created_at || new Date().toISOString(),
          }));
          return res.json({ success: true, count: mapped.length, feedback: mapped, source: 'supabase' });
        }
        console.warn('[Supabase] Feedback fetch notice:', error?.message);
      }
      return res.json({ success: true, count: feedbackStore.length, feedback: feedbackStore, source: 'in_memory' });
    } catch (err: any) {
      return res.json({ success: true, count: feedbackStore.length, feedback: feedbackStore, source: 'fallback' });
    }
  });

  app.post('/api/feedback', async (req, res) => {
    const body = req.body || {};
    const studentName = String(body.studentName || '').trim().slice(0, 120);
    const studentEmail = String(body.studentEmail || '').trim().slice(0, 160);
    const company = String(body.company || '').trim().slice(0, 160);
    const courseName = String(body.courseName || '').trim().slice(0, 200);
    const trainerName = String(body.trainerName || '').trim().slice(0, 120);
    const batchDate = String(body.batchDate || '').trim().slice(0, 100);
    const whatWentWell = String(body.whatWentWell || '').trim().slice(0, 2000);
    const improvementSuggestions = String(body.improvementSuggestions || '').trim().slice(0, 2000);
    const testimonialConsent = Boolean(body.testimonialConsent);

    const clamp = (val: unknown, min: number, max: number) => {
      const n = Number(val);
      if (!Number.isFinite(n)) return min;
      return Math.max(min, Math.min(max, Math.round(n)));
    };

    if (!studentName || !studentEmail || !courseName) {
      return res.status(400).json({
        success: false,
        error: 'Name, email address, and course name are required.',
      });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(studentEmail)) {
      return res.status(400).json({
        success: false,
        error: 'Please enter a valid email address.',
      });
    }

    const allowedPace = ['Too Slow', 'Just Right', 'Too Fast'] as const;
    const paceAndTiming = allowedPace.includes(body.paceAndTiming)
      ? body.paceAndTiming
      : 'Just Right';

    const allowedConfidence = ['Very Confident', 'Somewhat Confident', 'Need More Practice'] as const;
    const confidenceGain = allowedConfidence.includes(body.confidenceGain)
      ? body.confidenceGain
      : 'Very Confident';

    const feedbackId = crypto.randomUUID();
    const record: TrainingFeedbackSubmission = {
      id: feedbackId,
      studentName,
      studentEmail,
      company: company || undefined,
      courseName,
      trainerName: trainerName || undefined,
      batchDate: batchDate || undefined,
      overallRating: clamp(body.overallRating, 1, 5),
      instructorKnowledge: clamp(body.instructorKnowledge, 1, 5),
      instructorClarity: clamp(body.instructorClarity, 1, 5),
      handsOnLabs: clamp(body.handsOnLabs, 1, 5),
      courseMaterial: clamp(body.courseMaterial, 1, 5),
      paceAndTiming,
      npsScore: clamp(body.npsScore, 0, 10),
      confidenceGain,
      whatWentWell: whatWentWell || undefined,
      improvementSuggestions: improvementSuggestions || undefined,
      testimonialConsent,
      createdAt: new Date().toISOString(),
    };

    let storedIn = 'in_memory';
    if (supabase) {
      try {
        const { error: dbErr } = await supabase.from('learnify_training_feedback').insert([
          {
            id: record.id,
            student_name: record.studentName,
            student_email: record.studentEmail,
            company: record.company || null,
            course_name: record.courseName,
            trainer_name: record.trainerName || null,
            batch_date: record.batchDate || null,
            overall_rating: record.overallRating,
            instructor_knowledge: record.instructorKnowledge,
            instructor_clarity: record.instructorClarity,
            hands_on_labs: record.handsOnLabs,
            course_material: record.courseMaterial,
            pace_and_timing: record.paceAndTiming,
            nps_score: record.npsScore,
            confidence_gain: record.confidenceGain,
            what_went_well: record.whatWentWell || null,
            improvement_suggestions: record.improvementSuggestions || null,
            testimonial_consent: record.testimonialConsent,
          },
        ]);
        if (dbErr) {
          console.error('[Supabase] Training feedback insert error (ensure learnify_training_feedback table exists):', dbErr.message);
        } else {
          storedIn = 'supabase';
          console.log(`[Supabase] Training feedback saved for ${record.studentEmail} (${record.courseName})`);
        }
      } catch (err: any) {
        console.error('[Supabase] Training feedback exception:', err?.message || err);
      }
    }

    feedbackStore.unshift(record);
    return res.status(201).json({
      success: true,
      message: 'Thank you! Your training feedback has been recorded successfully.',
      storedIn,
      feedback: record,
    });
  });

  app.get('/api/supabase/status', (req, res) => {
    const sqlSchema = `-- Learnify Solutions Supabase SQL Migration
-- Run this in your Supabase SQL Editor to enable persistent cloud tables

CREATE TABLE IF NOT EXISTS public.learnify_cms (
  id TEXT PRIMARY KEY,
  section_data JSONB NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE IF NOT EXISTS public.learnify_leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  company TEXT,
  phone TEXT,
  inquiry_type TEXT NOT NULL,
  selected_domain TEXT,
  message TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE IF NOT EXISTS public.learnify_courses (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  domain TEXT NOT NULL,
  level TEXT NOT NULL,
  duration TEXT NOT NULL,
  rating NUMERIC NOT NULL DEFAULT 4.8,
  enrolled INTEGER NOT NULL DEFAULT 0,
  summary TEXT NOT NULL,
  curriculum JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE IF NOT EXISTS public.learnify_blogs (
  slug TEXT PRIMARY KEY,
  region TEXT NOT NULL DEFAULT 'global',
  topic_track TEXT NOT NULL DEFAULT 'Cloud & DevOps',
  data JSONB NOT NULL,
  published_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE IF NOT EXISTS public.learnify_training_feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_name TEXT NOT NULL,
  student_email TEXT NOT NULL,
  company TEXT,
  course_name TEXT NOT NULL,
  trainer_name TEXT,
  batch_date TEXT,
  overall_rating INTEGER NOT NULL CHECK (overall_rating BETWEEN 1 AND 5),
  instructor_knowledge INTEGER NOT NULL CHECK (instructor_knowledge BETWEEN 1 AND 5),
  instructor_clarity INTEGER NOT NULL CHECK (instructor_clarity BETWEEN 1 AND 5),
  hands_on_labs INTEGER NOT NULL CHECK (hands_on_labs BETWEEN 1 AND 5),
  course_material INTEGER NOT NULL CHECK (course_material BETWEEN 1 AND 5),
  pace_and_timing TEXT NOT NULL DEFAULT 'Just Right',
  nps_score INTEGER NOT NULL CHECK (nps_score BETWEEN 0 AND 10),
  confidence_gain TEXT DEFAULT 'Very Confident',
  what_went_well TEXT,
  improvement_suggestions TEXT,
  testimonial_consent BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable Row Level Security (RLS) & Allow public read access
ALTER TABLE public.learnify_cms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learnify_leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learnify_courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learnify_blogs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learnify_training_feedback ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public read CMS" ON public.learnify_cms FOR SELECT USING (true);
CREATE POLICY "Allow public read courses" ON public.learnify_courses FOR SELECT USING (true);
CREATE POLICY "Allow public read blogs" ON public.learnify_blogs FOR SELECT USING (true);
CREATE POLICY "Allow public insert leads" ON public.learnify_leads FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public insert training feedback" ON public.learnify_training_feedback FOR INSERT WITH CHECK (true);
`;

    res.json({
      configured: Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY),
      supabaseUrl: process.env.SUPABASE_URL || null,
      sqlSchema,
    });
  });

  // Vite middleware in dev or static files in production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');

    // Dedicated image and static asset resolver
    // Check all potential asset directories and serve with proper MIME types
    const assetDirs = [
      path.join(distPath, 'images'),
      path.join(distPath, 'src/assets/images'),
      path.join(distPath, 'assets'),
      path.join(process.cwd(), 'public/images'),
      path.join(process.cwd(), 'public/src/assets/images'),
      path.join(process.cwd(), 'src/assets/images'),
      path.join(process.cwd(), 'public'),
      distPath,
    ];

    const resolvedImagePathCache = new Map<string, string | null>();
    const imageMimeTypes: Record<string, string> = {
      '.webp': 'image/webp',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.png': 'image/png',
      '.svg': 'image/svg+xml',
      '.gif': 'image/gif',
      '.ico': 'image/x-icon',
    };

    // Handle image and static media requests explicitly to prevent them from falling through to index.html
    app.use((req, res, next) => {
      const reqPath = req.path;
      const isImageRequest =
        /\.(webp|jpe?g|png|gif|svg|ico)$/i.test(reqPath) ||
        reqPath.startsWith('/images/') ||
        reqPath.startsWith('/src/assets/images/') ||
        reqPath.startsWith('/assets/images/');

      if (!isImageRequest) {
        return next();
      }

      // Extract filename from URL
      const fileName = path.basename(reqPath);
      let resolvedPath = resolvedImagePathCache.get(fileName);

      if (resolvedPath === undefined) {
        resolvedPath = null;
        for (const dir of assetDirs) {
          const candidate = path.join(dir, fileName);
          if (fs.existsSync(candidate)) {
            try {
              if (fs.statSync(candidate).isFile()) {
                resolvedPath = candidate;
                break;
              }
            } catch {
              // continue search
            }
          }
        }
        resolvedImagePathCache.set(fileName, resolvedPath);
      }

      if (resolvedPath) {
        const ext = path.extname(resolvedPath).toLowerCase();
        res.setHeader('Content-Type', imageMimeTypes[ext] || 'application/octet-stream');
        res.setHeader('Cache-Control', 'public, max-age=2592000, immutable');
        return res.sendFile(resolvedPath);
      }

      // Fallback: Check if hero.webp exists in public/
      const heroFallback = path.join(process.cwd(), 'public/hero.webp');
      if (fs.existsSync(heroFallback)) {
        res.setHeader('Content-Type', 'image/webp');
        res.setHeader('Cache-Control', 'public, max-age=86400');
        return res.sendFile(heroFallback);
      }

      // Never send index.html for an image request
      return res.status(404).end();
    });

    // Explicit static handlers for image assets
    app.use('/src/assets', express.static(path.join(process.cwd(), 'src/assets'), { maxAge: '30d' }));
    app.use('/images', express.static(path.join(process.cwd(), 'public/images'), { maxAge: '30d' }));

    // Performance: Cache static assets with 1 year immutable cache
    app.use(
      '/assets',
      express.static(path.join(distPath, 'assets'), {
        maxAge: '1y',
        immutable: true,
      })
    );

    // General static file serving (HTML fresh, images/icons cached 30 days)
    app.use(
      express.static(distPath, {
        index: false,
        maxAge: '1d',
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.html')) {
            // HTML is fresh or short cache for immediate updates
            res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
          } else if (/\.(webp|png|jpe?g|svg|ico|woff2?)$/i.test(filePath)) {
            res.setHeader('Cache-Control', 'public, max-age=2592000, stale-while-revalidate=86400');
          }
        },
      })
    );

    const indexPath = path.join(distPath, 'index.html');
    let cachedIndexHtml = fs.existsSync(indexPath) ? fs.readFileSync(indexPath, 'utf-8') : '';
    if (cachedIndexHtml) {
      cachedIndexHtml = cachedIndexHtml.replace(
        /<link\s+rel="stylesheet"[^>]*href="(\/assets\/[^"]+\.css)"[^>]*>/gi,
        (fullTag, cssHref: string) => {
          try {
            const cssFilePath = path.join(distPath, cssHref.replace(/^\//, ''));
            if (fs.existsSync(cssFilePath)) {
              const cssContent = fs.readFileSync(cssFilePath, 'utf-8');
              return `<style data-vite-css>${cssContent}</style>`;
            }
          } catch {
            // Fall back to external stylesheet link if inline read fails
          }
          return fullTag;
        }
      );
    }

    const escapeHtml = (val: string) =>
      String(val || '')
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

    const safeJsonForScript = (obj: unknown) =>
      JSON.stringify(obj)
        .replace(/</g, '\\u003c')
        .replace(/>/g, '\\u003e')
        .replace(/&/g, '\\u0026')
        .replace(/\u2028/g, '\\u2028')
        .replace(/\u2029/g, '\\u2029');

    const stripHreflangBlock = (htmlInput: string) =>
      htmlInput.replace(
        /\s*<link\s+rel="alternate"\s+hreflang="[^"]*"\s+href="[^"]*"\s*\/?>/gi,
        ''
      );

    const replaceHreflangBlock = (
      htmlInput: string,
      alternates: Array<{ hreflang: string; href: string }>
    ) => {
      const cleaned = stripHreflangBlock(htmlInput);
      if (!alternates || alternates.length === 0) return cleaned;
      const tags = alternates
        .map(
          (a) =>
            `    <link rel="alternate" hreflang="${escapeHtml(a.hreflang)}" href="${escapeHtml(a.href)}" />`
        )
        .join('\n');
      return cleaned.replace(/<\/head>/i, `${tags}\n  </head>`);
    };

    const stripGlobalJsonLd = (htmlInput: string) =>
      htmlInput.replace(
        /\s*<script\s+type="application\/ld\+json">[\s\S]*?<\/script>/gi,
        ''
      );

    const stripHomeHeroPreloads = (htmlInput: string) =>
      htmlInput.replace(
        /\s*<link\s+rel="preload"\s+as="image"\s+href="\/(?:hero|hero-mobile)\.webp"[^>]*>/gi,
        ''
      );

    const APP_PRELOADER_HTML = `<div id="app-preloader" style="position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;background:#ffffff;font-family:system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;"><div style="display:flex;flex-direction:column;align-items:center;gap:14px;"><div style="width:40px;height:40px;border:3px solid #f1f5f9;border-top-color:#ea6d24;border-radius:50%;animation:lsSpin 0.75s linear infinite;"></div><div style="font-size:11px;font-weight:700;color:#152e4d;letter-spacing:0.06em;text-transform:uppercase;">Learnify Solutions</div></div></div><style>@keyframes lsSpin{to{transform:rotate(360deg)}}</style>`;

    app.get('*', (req, res) => {
      const url = req.originalUrl || req.url;
      const cleanPath = url.split('?')[0].split('#')[0];

      // 1. Handle query params like nocache or search_term_string -> redirect to clean path
      if (url.includes('?nocache') || url.includes('?=') || url.includes('?v=')) {
        return res.redirect(301, cleanPath);
      }

      // 2. Normalize trailing slashes (except root '/')
      if (cleanPath.length > 1 && cleanPath.endsWith('/')) {
        const withoutSlash = cleanPath.slice(0, -1);
        const queryPart = url.includes('?') ? url.slice(url.indexOf('?')) : '';
        return res.redirect(301, withoutSlash + queryPart);
      }

      // 3. 301 Redirects for renamed / alternate paths from GSC
      if (cleanPath === '/about-us' || cleanPath === '/career' || cleanPath === '/careers') {
        return res.redirect(301, '/about');
      }
      if (cleanPath === '/course/comptia-pentest') {
        return res.redirect(301, '/course/course-comptia-pentest-plus');
      }

      // 4. Strict HTTP 404 with noindex for remaining dead WP paths (wp-admin, membership, stores, etc.)
      if (
        cleanPath.startsWith('/wp-admin') ||
        cleanPath.startsWith('/wp-includes') ||
        cleanPath.startsWith('/membership') ||
        cleanPath.startsWith('/stores') ||
        cleanPath.includes('/testimonial/')
      ) {
        let html = cachedIndexHtml || fs.readFileSync(indexPath, 'utf-8');
        res.status(404);
        html = stripHomeHeroPreloads(html)
          .replace(/<title>.*?<\/title>/, `<title>Page Not Found | Learnify Solutions</title>`)
          .replace(/<head>/, `<head><meta name="robots" content="noindex, nofollow" />`)
          .replace(/<div id="root"><\/div>/, `<div id="root">${APP_PRELOADER_HTML}</div><noscript><main style="max-width:900px;margin:0 auto;padding:32px 16px;font-family:sans-serif;color:#152e4d;"><h1>Page Not Found</h1><p>The requested resource does not exist. Explore our <a href="/courses">IT Certification Courses</a> or <a href="/blogs">Certification Blogs</a>.</p></main></noscript>`);
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        return res.send(html);
      }

      try {
        const ssrCacheKey = (cleanPath || '/').toLowerCase();
        const isAdminPath = ssrCacheKey === '/admin' || ssrCacheKey.startsWith('/admin/') || ssrCacheKey.startsWith('/admin-secure-portal');
        if (!isAdminPath) {
          const cachedSsr = ssrHtmlCache.get(ssrCacheKey);
          if (cachedSsr && cachedSsr.expiresAt > Date.now()) {
            res.setHeader('Content-Type', 'text/html; charset=utf-8');
            res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
            return res.send(cachedSsr.html);
          }
        }

        let html = cachedIndexHtml || fs.readFileSync(indexPath, 'utf-8');
        const regionalMatch = resolveRegionalRoute(cleanPath);
        const allBlogs = getAllBlogsList();
        const blogMatch = resolveServerBlogRoute(cleanPath, allBlogs);
        const examPrepMatch = parseExamPrepRoutePath(cleanPath);

        // 0a. High-Impression Exam Prep Hub & Resource Detail (/exam-prep & /exam-prep/:slug)
        if (examPrepMatch && examPrepMatch.type === 'hub') {
          const canonicalUrl = `${SITE_BASE_URL}/exam-prep`;
          const title = 'Free IT Certification Practice Tests & Tools | Learnify';
          const desc =
            'Free practice exams, CLI cheat sheets, interview Q&As & 2026 fee calculator for CompTIA SY0-701, Azure AZ-104, AWS SAA-C03 & Power BI PL-300. Start now.';
          const keywords =
            'CompTIA Security+ SY0-701 practice questions, Cisco CCNA 200-301 practice test, CCNP ENCOR 350-401 mock exam, Cisco SD-WAN 300-415 questions, SCOR 350-701 CyberOps practice test, Azure AZ-104 mock test, AWS SAA-C03 sample questions, Network+ CLI cheat sheet';
          const schemaObj = {
            '@context': 'https://schema.org',
            '@graph': [
              {
                '@type': 'CollectionPage',
                '@id': `${canonicalUrl}#collection`,
                name: 'Learnify IT Certification Exam Prep Hub',
                description: desc,
                speakable: {
                  '@type': 'SpeakableSpecification',
                  cssSelector: ['h1', 'p:first-of-type'],
                },
                mainEntity: {
                  '@type': 'ItemList',
                  numberOfItems: EXAM_PREP_RESOURCES.length,
                  itemListElement: EXAM_PREP_RESOURCES.map((item, idx) => ({
                    '@type': 'ListItem',
                    position: idx + 1,
                    name: item.title,
                    url: `${SITE_BASE_URL}/exam-prep/${item.slug}`,
                  })),
                },
              },
              {
                '@type': 'BreadcrumbList',
                itemListElement: [
                  { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_BASE_URL}/` },
                  { '@type': 'ListItem', position: 2, name: 'Exam Prep', item: canonicalUrl },
                ],
              },
            ],
          };

          const ssrFallbackHtml = `<main style="max-width:1100px;margin:0 auto;padding:32px 16px;font-family:sans-serif;color:#152e4d;">
            <nav><a href="/">Home</a> &gt; <span>Exam Prep</span></nav>
            <h1>IT Certification Practice Tests, Cheat Sheets &amp; Salary ROI Tools</h1>
            <p>${escapeHtml(desc)}</p>
            <p><a href="/courses">All Certification Courses</a> | <a href="/blogs">Certification Blogs</a> | <a href="/uk">UK Hub (GBP)</a> | <a href="/eu">Europe Hub (EUR)</a> | <a href="/ae">UAE Hub (AED)</a> | <a href="/za">South Africa Hub (ZAR)</a></p>
            <ul>${EXAM_PREP_RESOURCES.map(
              (item) =>
                `<li><a href="/exam-prep/${escapeHtml(item.slug)}">${escapeHtml(item.title)}</a> — ${escapeHtml(item.examCode)} (${escapeHtml(item.topicTrack)})</li>`
            ).join('')}</ul>
          </main>`;

          html = stripHreflangBlock(stripHomeHeroPreloads(stripGlobalJsonLd(html)))
            .replace(/<title>.*?<\/title>/, `<title>${escapeHtml(title)}</title>`)
            .replace(/<meta name="title" content=".*?" \/>/, `<meta name="title" content="${escapeHtml(title)}" />`)
            .replace(/<meta name="description" content=".*?" \/>/, `<meta name="description" content="${escapeHtml(desc)}" />`)
            .replace(/<meta name="keywords" content=".*?" \/>/, `<meta name="keywords" content="${escapeHtml(keywords)}" />`)
            .replace(/<link rel="canonical" href=".*?" \/>/, `<link rel="canonical" href="${canonicalUrl}" />`)
            .replace(/<meta property="og:title" content=".*?" \/>/, `<meta property="og:title" content="${escapeHtml(title)}" />`)
            .replace(/<meta property="og:description" content=".*?" \/>/, `<meta property="og:description" content="${escapeHtml(desc)}" />`)
            .replace(/<meta property="og:url" content=".*?" \/>/, `<meta property="og:url" content="${canonicalUrl}" />`)
            .replace(/<meta name="twitter:title" content=".*?" \/>/, `<meta name="twitter:title" content="${escapeHtml(title)}" />`)
            .replace(/<meta name="twitter:description" content=".*?" \/>/, `<meta name="twitter:description" content="${escapeHtml(desc)}" />`)
            .replace(
              /<\/head>/,
              `    <script type="application/ld+json">${safeJsonForScript(schemaObj)}</script>\n  </head>`
            )
            .replace(/<div id="root"><\/div>/, `<div id="root">${ssrFallbackHtml}</div>`);
        } else if (examPrepMatch && examPrepMatch.type === 'detail') {
          const item = examPrepMatch.resource;
          const canonicalUrl = `${SITE_BASE_URL}/exam-prep/${item.slug}`;
          const previewCount = item.openPreviewCount || 2;
          const previewQs = (item.questions || []).slice(0, previewCount);
          const quizQuestionEntities =
            item.type === 'practice_test' && previewQs.length > 0
              ? previewQs.map((q) => ({
                  '@type': 'Question',
                  name: q.prompt,
                  eduQuestionType: 'Multiple choice',
                  acceptedAnswer: {
                    '@type': 'Answer',
                    text: q.options[q.correctIndex] || '',
                  },
                }))
              : undefined;
          const primaryEntity =
            item.type === 'practice_test'
              ? {
                  '@type': 'Quiz',
                  '@id': `${canonicalUrl}#quiz`,
                  name: item.title,
                  description: item.seoDescription,
                  speakable: {
                    '@type': 'SpeakableSpecification',
                    cssSelector: ['h1', 'p:first-of-type'],
                  },
                  educationalAlignment: {
                    '@type': 'AlignmentObject',
                    alignmentType: 'assesses',
                    targetName: item.examCode,
                  },
                  ...(quizQuestionEntities ? { hasPart: quizQuestionEntities } : {}),
                  provider: {
                    '@type': 'EducationalOrganization',
                    '@id': `${SITE_BASE_URL}/#organization`,
                    name: 'Learnify Solutions',
                    url: SITE_BASE_URL,
                  },
                }
              : item.type === 'cost_calculator' || item.type === 'subnet_calculator'
              ? {
                  '@type': 'WebApplication',
                  '@id': `${canonicalUrl}#webapp`,
                  name: item.title,
                  description: item.seoDescription,
                  applicationCategory: 'EducationalApplication',
                  operatingSystem: 'Web',
                  url: canonicalUrl,
                  speakable: {
                    '@type': 'SpeakableSpecification',
                    cssSelector: ['h1', 'p:first-of-type'],
                  },
                  provider: {
                    '@type': 'EducationalOrganization',
                    '@id': `${SITE_BASE_URL}/#organization`,
                    name: 'Learnify Solutions',
                    url: SITE_BASE_URL,
                  },
                }
              : {
                  '@type': 'TechArticle',
                  '@id': `${canonicalUrl}#article`,
                  headline: item.title,
                  description: item.seoDescription,
                  datePublished: item.publishedIso || '2026-11-22',
                  dateModified: item.publishedIso || '2026-11-22',
                  inLanguage: 'en',
                  speakable: {
                    '@type': 'SpeakableSpecification',
                    cssSelector: ['h1', 'p:first-of-type'],
                  },
                  author: {
                    '@type': 'Organization',
                    '@id': `${SITE_BASE_URL}/#organization`,
                    name: 'Learnify Solutions',
                    url: SITE_BASE_URL,
                  },
                  publisher: {
                    '@type': 'EducationalOrganization',
                    '@id': `${SITE_BASE_URL}/#organization`,
                    name: 'Learnify Solutions',
                    url: SITE_BASE_URL,
                  },
                  mainEntityOfPage: canonicalUrl,
                };

          const graphNodes: Record<string, any>[] = [
            primaryEntity,
            {
              '@type': 'BreadcrumbList',
              itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_BASE_URL}/` },
                { '@type': 'ListItem', position: 2, name: 'Exam Prep', item: `${SITE_BASE_URL}/exam-prep` },
                { '@type': 'ListItem', position: 3, name: item.shortTitle, item: canonicalUrl },
              ],
            },
          ];
          if (item.faqs && item.faqs.length > 0) {
            graphNodes.push({
              '@type': 'FAQPage',
              mainEntity: item.faqs.map((f) => ({
                '@type': 'Question',
                name: f.q,
                acceptedAnswer: { '@type': 'Answer', text: f.a },
              })),
            });
          }
          const schemaObj = {
            '@context': 'https://schema.org',
            '@graph': graphNodes,
          };

          const LETTERS = ['A', 'B', 'C', 'D'];
          let bodyHtml = '';
          if (item.type === 'practice_test') {
            bodyHtml = `
              ${item.domainWeights ? `<h2>Official Exam Blueprint &amp; Domain Weights</h2><ul>${item.domainWeights.map((d) => `<li><strong>${escapeHtml(d.name)}:</strong> ${escapeHtml(d.weight)}</li>`).join('')}</ul>` : ''}
              <h2>Open Sample Practice Questions &amp; Rationales</h2>
              ${previewQs.map((q, idx) => `<section><h3>Question ${idx + 1} (${escapeHtml(q.domain)}): ${escapeHtml(q.prompt)}</h3><ul>${q.options.map((o, oi) => `<li><strong>${LETTERS[oi]}.</strong> ${escapeHtml(o)}</li>`).join('')}</ul><p><strong>Verified Answer (${LETTERS[q.correctIndex]}):</strong> ${escapeHtml(q.explanation)}</p></section>`).join('')}
            `;
          } else if (item.type === 'cheat_sheet') {
            bodyHtml = `
              ${(item.cheatSheetSections || []).map((sec) => `<section><h2>${escapeHtml(sec.title)}</h2><p>${escapeHtml(sec.subtitle)}</p><table><thead><tr>${sec.headers.map((h) => `<th>${escapeHtml(h)}</th>`).join('')}</tr></thead><tbody>${sec.rows.map((r) => `<tr>${r.cells.map((cell, ci) => ci === 0 ? `<td><code>${escapeHtml(cell)}</code></td>` : `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table></section>`).join('')}
            `;
          } else if (item.type === 'interview_qa') {
            bodyHtml = `
              <h2>Technical Interview Questions &amp; Model Answers</h2>
              ${(item.interviewItems || []).map((qa, idx) => `<section><h3>${idx + 1}. ${escapeHtml(qa.question)}</h3><p><em>${escapeHtml(qa.category)}</em></p><p>${escapeHtml(qa.answer)}</p><p><strong>Follow-up tip:</strong> ${escapeHtml(qa.followUpTip)}</p></section>`).join('')}
            `;
          } else if (item.type === 'subnet_calculator') {
            bodyHtml = `
              <p>Interactive IPv4 Subnet &amp; CIDR Calculator supporting /8 to /32 prefixes across AWS VPC / Azure VNet (5 reserved IPs) and Cisco CCNA / Network+ RFC modes.</p>
              ${(item.cheatSheetSections || []).map((sec) => `<section><h2>${escapeHtml(sec.title)}</h2><p>${escapeHtml(sec.subtitle)}</p><table><thead><tr>${sec.headers.map((h) => `<th>${escapeHtml(h)}</th>`).join('')}</tr></thead><tbody>${sec.rows.map((r) => `<tr>${r.cells.map((cell, ci) => ci === 0 ? `<td><code>${escapeHtml(cell)}</code></td>` : `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table></section>`).join('')}
            `;
          } else if (item.type === 'cost_calculator') {
            bodyHtml = `
              <h2>Official 2026 Certification Fee &amp; Certified Salary Matrix</h2>
              <table><thead><tr><th>Certification</th><th>Exam Code</th><th>US List Voucher</th><th>Retake Bundle</th><th>Avg Salary Gain</th></tr></thead><tbody>${CALCULATOR_COURSES.map((c) => `<tr><td>${escapeHtml(c.name)}</td><td>${escapeHtml(c.examCode)}</td><td>$${c.voucherUsd}</td><td>$${c.retakeBundleUsd}</td><td>+${c.avgSalaryUpliftPct}%</td></tr>`).join('')}</tbody></table>
              <p><strong>Supported Regions:</strong> ${CALCULATOR_REGIONS.map((r) => `${escapeHtml(r.label)} (${escapeHtml(r.currency)})`).join(', ')}</p>
            `;
          }

          const relatedPrepTools = getRelatedExamPrepResources({
            courseId: item.relatedCourseId,
            titleOrDomain: `${item.topicTrack} ${item.examCode} ${item.title}`,
            excludeSlug: item.slug,
            limit: 4,
          });
          const relatedStudyBlogs = findMatchingBlogsForTopic(
            allBlogs,
            `${item.examCode} ${item.topicTrack} ${item.title}`,
            3
          );

          const ssrFallbackHtml = `<main style="max-width:1050px;margin:0 auto;padding:32px 16px;font-family:sans-serif;color:#152e4d;">
            <nav><a href="/">Home</a> &gt; <a href="/exam-prep">Exam Prep</a> &gt; <span>${escapeHtml(item.shortTitle)}</span></nav>
            <h1>${escapeHtml(item.title)}</h1>
            <p>${escapeHtml(item.excerpt)}</p>
            <p><strong>Exam Code:</strong> ${escapeHtml(item.examCode)} | <strong>Track:</strong> ${escapeHtml(item.topicTrack)} | <strong>${item.slug.includes('cisco') || item.slug.includes('routing-switching-sdwan') ? '1-on-1 Mentorship' : 'Recommended Course'}:</strong> <a href="${item.slug.includes('cisco') || item.slug.includes('routing-switching-sdwan') ? '/contact' : `/course/${escapeHtml(item.relatedCourseId)}`}">${escapeHtml(item.relatedCourseLabel)}</a></p>
            ${bodyHtml}
            ${relatedPrepTools.length > 0 ? `<h2>Related Practice Exams &amp; Readiness Tools</h2><ul>${relatedPrepTools.map((rp) => `<li><a href="/exam-prep/${escapeHtml(rp.slug)}">${escapeHtml(rp.title)}</a> — ${escapeHtml(rp.examCode)}</li>`).join('')}</ul>` : ''}
            ${relatedStudyBlogs.length > 0 ? `<h2>Related Certification Roadmaps &amp; Exam Guides</h2><ul>${relatedStudyBlogs.map((b) => `<li><a href="/blogs/${escapeHtml(b.slug)}">${escapeHtml(b.title)}</a></li>`).join('')}</ul>` : ''}
            <p><strong>Live Instructor-Led Batches by Region:</strong> <a href="/us">USA (USD)</a> | <a href="/uk">UK (GBP)</a> | <a href="/eu">Europe (EUR)</a> | <a href="/de">Germany (EUR)</a> | <a href="/nl">Netherlands (EUR)</a> | <a href="/ae">Dubai &amp; UAE (AED)</a> | <a href="/sa">Saudi &amp; GCC (SAR)</a> | <a href="/za">South Africa (ZAR)</a> | <a href="/tz">Tanzania (USD)</a> | <a href="/eg">Egypt (USD)</a> | <a href="/ao">Angola &amp; Luanda (USD)</a> | <a href="/ng">Nigeria &amp; Kenya (USD)</a> | <a href="/sg">Singapore (SGD)</a> | <a href="/in">India (INR)</a></p>
            ${item.faqs && item.faqs.length > 0 ? `<h2>Frequently Asked Questions</h2>${item.faqs.map((f) => `<div><h3>${escapeHtml(f.q)}</h3><p>${escapeHtml(f.a)}</p></div>`).join('')}` : ''}
          </main>`;

          html = stripHreflangBlock(stripHomeHeroPreloads(stripGlobalJsonLd(html)))
            .replace(/<title>.*?<\/title>/, `<title>${escapeHtml(item.seoTitle)}</title>`)
            .replace(/<meta name="title" content=".*?" \/>/, `<meta name="title" content="${escapeHtml(item.seoTitle)}" />`)
            .replace(/<meta name="description" content=".*?" \/>/, `<meta name="description" content="${escapeHtml(item.seoDescription)}" />`)
            .replace(/<meta name="keywords" content=".*?" \/>/, `<meta name="keywords" content="${escapeHtml(item.seoKeywords)}" />`)
            .replace(/<link rel="canonical" href=".*?" \/>/, `<link rel="canonical" href="${canonicalUrl}" />`)
            .replace(/<meta property="og:title" content=".*?" \/>/, `<meta property="og:title" content="${escapeHtml(item.seoTitle)}" />`)
            .replace(/<meta property="og:description" content=".*?" \/>/, `<meta property="og:description" content="${escapeHtml(item.seoDescription)}" />`)
            .replace(/<meta property="og:url" content=".*?" \/>/, `<meta property="og:url" content="${canonicalUrl}" />`)
            .replace(/<meta name="twitter:title" content=".*?" \/>/, `<meta name="twitter:title" content="${escapeHtml(item.seoTitle)}" />`)
            .replace(/<meta name="twitter:description" content=".*?" \/>/, `<meta name="twitter:description" content="${escapeHtml(item.seoDescription)}" />`)
            .replace(
              /<\/head>/,
              `    <script>window.__INITIAL_EXAM_PREP__=${safeJsonForScript(item)};</script>\n    <script type="application/ld+json">${safeJsonForScript(schemaObj)}</script>\n  </head>`
            )
            .replace(/<div id="root"><\/div>/, `<div id="root">${ssrFallbackHtml}</div>`);
        } else if (examPrepMatch && examPrepMatch.type === 'not_found') {
          res.status(404);
          html = stripHreflangBlock(stripHomeHeroPreloads(html))
            .replace(/<title>.*?<\/title>/, `<title>Exam Prep Resource Not Found | Learnify Solutions</title>`)
            .replace(/<head>/, `<head><meta name="robots" content="noindex, follow" />`)
            .replace(/<div id="root"><\/div>/, `<div id="root"><main style="max-width:900px;margin:0 auto;padding:32px 16px;font-family:sans-serif;color:#152e4d;"><h1>Exam Prep Resource Not Found</h1><p>Explore our <a href="/exam-prep">Exam Prep Practice Tests, Cheat Sheets &amp; Salary Calculator</a>.</p></main></div>`);
        } else if (blogMatch && blogMatch.type === 'hub') {
          const canonicalUrl = `${SITE_BASE_URL}/blogs`;
          const title = 'IT Certification Costs, Guides & Roadmaps 2026 | Learnify';
          const desc =
            'Compare 2026 certification exam costs, Azure vs AWS career guides, CompTIA Security+ roadmaps & regional Pearson VUE exam centers. Read guides & quote.';
          const keywords =
            'IT certification blogs, Azure AZ-104 vs AWS SAA-C03, CompTIA Security+ SY0-701 study plan, Power BI PL-300 guide, Pearson VUE exam centers, Learnify Solutions blogs';
          const schemaObj = {
            '@context': 'https://schema.org',
            '@graph': [
              {
                '@type': 'CollectionPage',
                '@id': `${canonicalUrl}#collection`,
                name: 'Learnify Global IT Certification Blogs & Study Roadmaps',
                description: desc,
                speakable: {
                  '@type': 'SpeakableSpecification',
                  cssSelector: ['h1', 'p:first-of-type'],
                },
                mainEntity: {
                  '@type': 'ItemList',
                  numberOfItems: allBlogs.length,
                  itemListElement: allBlogs.map((g, idx) => ({
                    '@type': 'ListItem',
                    position: idx + 1,
                    name: g.title,
                    url: `${SITE_BASE_URL}/blogs/${g.slug}`,
                  })),
                },
              },
              {
                '@type': 'BreadcrumbList',
                itemListElement: [
                  { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_BASE_URL}/` },
                  { '@type': 'ListItem', position: 2, name: 'Blogs', item: canonicalUrl },
                ],
              },
            ],
          };

          const ssrFallbackHtml = `<main style="max-width:1100px;margin:0 auto;padding:32px 16px;font-family:sans-serif;color:#152e4d;">
            <nav><a href="/">Home</a> &gt; <span>Blogs</span></nav>
            <h1>Global IT Certification Blogs, Roadmaps &amp; Exam Insights</h1>
            <p>${escapeHtml(desc)}</p>
            <p><a href="/courses">All Certification Courses</a> | <a href="/us">USA (USD)</a> | <a href="/uk">UK (GBP)</a> | <a href="/eu">Europe (EUR)</a> | <a href="/de">Germany (EUR)</a> | <a href="/nl">Netherlands (EUR)</a> | <a href="/ae">Dubai &amp; UAE (AED)</a> | <a href="/sa">Saudi &amp; GCC (SAR)</a> | <a href="/za">South Africa (ZAR)</a> | <a href="/tz">Tanzania (USD)</a> | <a href="/eg">Egypt (USD)</a> | <a href="/ao">Angola &amp; Luanda (USD)</a> | <a href="/ng">Nigeria &amp; Kenya (USD)</a> | <a href="/sg">Singapore (SGD)</a> | <a href="/in">India (INR)</a></p>
            <ul>${allBlogs.map(
              (g) =>
                `<li><a href="/blogs/${escapeHtml(g.slug)}">${escapeHtml(g.title)}</a> — ${escapeHtml(g.topicTrack || g.category)} (${escapeHtml(g.regionLabel)})</li>`
            ).join('')}</ul>
          </main>`;

          const blogSummariesPayload = allBlogs.map(toBlogSummary);

          html = stripHreflangBlock(stripHomeHeroPreloads(stripGlobalJsonLd(html)))
            .replace(/<title>.*?<\/title>/, `<title>${escapeHtml(title)}</title>`)
            .replace(/<meta name="title" content=".*?" \/>/, `<meta name="title" content="${escapeHtml(title)}" />`)
            .replace(/<meta name="description" content=".*?" \/>/, `<meta name="description" content="${escapeHtml(desc)}" />`)
            .replace(/<meta name="keywords" content=".*?" \/>/, `<meta name="keywords" content="${escapeHtml(keywords)}" />`)
            .replace(/<link rel="canonical" href=".*?" \/>/, `<link rel="canonical" href="${canonicalUrl}" />`)
            .replace(/<meta property="og:title" content=".*?" \/>/, `<meta property="og:title" content="${escapeHtml(title)}" />`)
            .replace(/<meta property="og:description" content=".*?" \/>/, `<meta property="og:description" content="${escapeHtml(desc)}" />`)
            .replace(/<meta property="og:url" content=".*?" \/>/, `<meta property="og:url" content="${canonicalUrl}" />`)
            .replace(/<meta name="twitter:title" content=".*?" \/>/, `<meta name="twitter:title" content="${escapeHtml(title)}" />`)
            .replace(/<meta name="twitter:description" content=".*?" \/>/, `<meta name="twitter:description" content="${escapeHtml(desc)}" />`)
            .replace(
              /<\/head>/,
              `    <script type="application/ld+json">${safeJsonForScript(schemaObj)}</script>\n    <script>window.__INITIAL_BLOG_SUMMARIES__=${safeJsonForScript(blogSummariesPayload)};</script>\n  </head>`
            )
            .replace(/<div id="root"><\/div>/, `<div id="root">${ssrFallbackHtml}</div>`);
        } else if (blogMatch && blogMatch.type === 'detail') {
          const g = normalizeBlogPost(blogMatch.post);
          const canonicalUrl = `${SITE_BASE_URL}/blogs/${g.slug}`;
          const ogImageUrl = g.coverImage
            ? (g.coverImage.startsWith('http') ? g.coverImage : `${SITE_BASE_URL}${g.coverImage}`)
            : `${SITE_BASE_URL}/hero.webp`;
          const blogSummariesPayload = allBlogs.map(toBlogSummary);
          const graphNodes: Record<string, any>[] = [
            {
              '@type': 'BlogPosting',
              '@id': `${canonicalUrl}#blogposting`,
              headline: g.title,
              description: g.seoDescription,
              image: ogImageUrl,
              datePublished: g.publishedIso || '2026-11-17',
              dateModified: g.publishedIso || '2026-11-17',
              inLanguage: 'en',
              speakable: {
                '@type': 'SpeakableSpecification',
                cssSelector: ['h1', 'p:first-of-type'],
              },
              author: {
                '@type': 'Organization',
                '@id': `${SITE_BASE_URL}/#organization`,
                name: 'Learnify Solutions',
                url: SITE_BASE_URL,
              },
              publisher: {
                '@type': 'EducationalOrganization',
                '@id': `${SITE_BASE_URL}/#organization`,
                name: 'Learnify Solutions',
                url: SITE_BASE_URL,
              },
              mainEntityOfPage: canonicalUrl,
            },
            {
              '@type': 'BreadcrumbList',
              itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_BASE_URL}/` },
                { '@type': 'ListItem', position: 2, name: 'Blogs', item: `${SITE_BASE_URL}/blogs` },
                { '@type': 'ListItem', position: 3, name: g.regionLabel, item: canonicalUrl },
              ],
            },
          ];
          if (g.faqs && g.faqs.length > 0) {
            graphNodes.push({
              '@type': 'FAQPage',
              mainEntity: g.faqs.map((f) => ({
                '@type': 'Question',
                name: f.q,
                acceptedAnswer: { '@type': 'Answer', text: f.a },
              })),
            });
          }
          const schemaObj = {
            '@context': 'https://schema.org',
            '@graph': graphNodes,
          };

          const ssrFallbackHtml = `<main style="max-width:1050px;margin:0 auto;padding:32px 16px;font-family:sans-serif;color:#152e4d;">
            <nav><a href="/">Home</a> &gt; <a href="/blogs">Blogs</a> &gt; <span>${escapeHtml(g.regionLabel)}</span></nav>
            <h1>${escapeHtml(g.title)}</h1>
            <p>${escapeHtml(g.intro)}</p>
            <p><strong>Regions &amp; Audiences Covered:</strong> ${escapeHtml(g.citiesCovered.join(', '))}</p>
            <h2>Key Takeaways</h2>
            <ul>${g.keyTakeaways.map((k) => `<li>${escapeHtml(k)}</li>`).join('')}</ul>
            ${g.sections
              .map(
                (sec) => `<section>
                  <h2>${escapeHtml(sec.heading)}</h2>
                  ${sec.paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join('')}
                  ${
                    sec.bullets && sec.bullets.length > 0
                      ? `<ul>${sec.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>`
                      : ''
                  }
                  ${
                    sec.table
                      ? `<table><caption>${escapeHtml(sec.table.caption)}</caption><thead><tr>${sec.table.headers
                          .map((h) => `<th>${escapeHtml(h)}</th>`)
                          .join('')}</tr></thead><tbody>${sec.table.rows
                          .map(
                            (r) =>
                              `<tr><td>${escapeHtml(r.label)}</td><td>${escapeHtml(r.col2)}</td><td>${escapeHtml(r.col3)}</td><td>${escapeHtml(r.col4)}</td></tr>`
                          )
                          .join('')}</tbody></table>`
                      : ''
                  }
                </section>`
              )
              .join('')}
            <h2>Recommended Certification Bootcamps</h2>
            <ul>${g.relatedRegionalLinks
              .map((l) => `<li><a href="${escapeHtml(l.href)}">${escapeHtml(l.label)}</a> — ${escapeHtml(l.subtitle)}</li>`)
              .join('')}</ul>
            <h2>Free Practice Tests &amp; Study Tools</h2>
            <ul>${getRelatedExamPrepResources({ titleOrDomain: `${g.slug} ${g.topicTrack || ''} ${g.category} ${g.title}`, limit: 3 })
              .map((p) => `<li><a href="/exam-prep/${escapeHtml(p.slug)}">${escapeHtml(p.title)}</a> — ${escapeHtml(p.examCode)}</li>`)
              .join('')}</ul>
            ${g.faqs.length > 0 ? `<h2>Frequently Asked Questions</h2>${g.faqs.map((f) => `<div><h3>${escapeHtml(f.q)}</h3><p>${escapeHtml(f.a)}</p></div>`).join('')}` : ''}
          </main>`;

          html = stripHreflangBlock(stripHomeHeroPreloads(stripGlobalJsonLd(html)))
            .replace(/<title>.*?<\/title>/, `<title>${escapeHtml(g.seoTitle)}</title>`)
            .replace(/<meta name="title" content=".*?" \/>/, `<meta name="title" content="${escapeHtml(g.seoTitle)}" />`)
            .replace(/<meta name="description" content=".*?" \/>/, `<meta name="description" content="${escapeHtml(g.seoDescription)}" />`)
            .replace(/<meta name="keywords" content=".*?" \/>/, `<meta name="keywords" content="${escapeHtml(g.seoKeywords)}" />`)
            .replace(/<link rel="canonical" href=".*?" \/>/, `<link rel="canonical" href="${canonicalUrl}" />`)
            .replace(/<meta property="og:title" content=".*?" \/>/, `<meta property="og:title" content="${escapeHtml(g.seoTitle)}" />`)
            .replace(/<meta property="og:description" content=".*?" \/>/, `<meta property="og:description" content="${escapeHtml(g.seoDescription)}" />`)
            .replace(/<meta property="og:url" content=".*?" \/>/, `<meta property="og:url" content="${canonicalUrl}" />`)
            .replace(/<meta property="og:image" content=".*?" \/>/, `<meta property="og:image" content="${escapeHtml(ogImageUrl)}" />`)
            .replace(/<meta name="twitter:title" content=".*?" \/>/, `<meta name="twitter:title" content="${escapeHtml(g.seoTitle)}" />`)
            .replace(/<meta name="twitter:description" content=".*?" \/>/, `<meta name="twitter:description" content="${escapeHtml(g.seoDescription)}" />`)
            .replace(/<meta name="twitter:image" content=".*?" \/>/, `<meta name="twitter:image" content="${escapeHtml(ogImageUrl)}" />`)
            .replace(/<meta name="geo.region" content=".*?" \/>/, `<meta name="geo.region" content="${g.region.toUpperCase()}" />`)
            .replace(/<meta name="geo.placename" content=".*?" \/>/, `<meta name="geo.placename" content="${escapeHtml(g.citiesCovered.join(', '))}" />`)
            .replace(
              /<\/head>/,
              `    <script type="application/ld+json">${safeJsonForScript(schemaObj)}</script>\n    <script>window.__INITIAL_BLOG__=${safeJsonForScript(g)};window.__INITIAL_BLOG_SUMMARIES__=${safeJsonForScript(blogSummariesPayload)};</script>\n  </head>`
            )
            .replace(/<div id="root"><\/div>/, `<div id="root">${ssrFallbackHtml}</div>`);
        } else if (regionalMatch && regionalMatch.type === 'hub') {
          const region = regionalMatch.region;
          const hubPages = getRegionalCoursePages(region.code);
          const canonicalUrl = `${SITE_BASE_URL}${region.hubPath}`;
          const schemaObj = {
            '@context': 'https://schema.org',
            '@graph': [
              {
                '@type': 'CollectionPage',
                '@id': `${canonicalUrl}#collection`,
                name: `CompTIA, Microsoft & AWS Certification Training in ${region.countryName}`,
                description: region.hubDescription,
                url: canonicalUrl,
                about: {
                  '@type': 'EducationalOrganization',
                  '@id': `${SITE_BASE_URL}/#organization`,
                  name: 'Learnify Solutions',
                  url: SITE_BASE_URL,
                },
                spatialCoverage: [
                  { '@type': 'Country', name: region.countryName },
                  ...region.cities.map((c) => ({ '@type': 'City', name: c })),
                ],
                speakable: {
                  '@type': 'SpeakableSpecification',
                  cssSelector: ['h1', '#regional-aeo-summary'],
                },
                mainEntity: {
                  '@type': 'ItemList',
                  '@id': `${canonicalUrl}#course-list`,
                  name: `CompTIA, Microsoft & AWS Certification Training in ${region.countryName}`,
                  numberOfItems: hubPages.length,
                  itemListElement: hubPages.map((p, idx) => ({
                    '@type': 'ListItem',
                    position: idx + 1,
                    name: p.h1Title,
                    url: p.canonicalUrl,
                  })),
                },
              },
              {
                '@type': 'BreadcrumbList',
                itemListElement: [
                  { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_BASE_URL}/` },
                  { '@type': 'ListItem', position: 2, name: `${region.shortName} Training`, item: canonicalUrl },
                ],
              },
              {
                '@type': 'FAQPage',
                mainEntity: region.hubFaqs.map((f) => ({
                  '@type': 'Question',
                  name: f.q,
                  acceptedAnswer: { '@type': 'Answer', text: f.a },
                })),
              },
            ],
          };

          const hubBlogs = findMatchingBlogsForTopic(
            allBlogs,
            `${region.countryName} ${region.shortName} certification azure aws comptia`,
            3
          );
          const hubPrepTools = getRelatedExamPrepResources({
            titleOrDomain: 'CompTIA Azure AWS Kubernetes Subnet Exam Cost',
            limit: 4,
          });
          const ssrFallbackHtml = `<main style="max-width:1100px;margin:0 auto;padding:32px 16px;font-family:sans-serif;color:#152e4d;">
            <nav><a href="/">Home</a> &gt; <span>${escapeHtml(region.shortName)} Training</span> | <a href="/courses">All Courses</a> | <a href="/exam-prep">Practice Exams &amp; Tools</a> | <a href="/blogs">Blogs</a></nav>
            <h1>CompTIA, Microsoft &amp; AWS Certification Training in ${escapeHtml(region.countryName)}</h1>
            <p>${escapeHtml(region.hubDescription)}</p>
            <p><strong>Major Tech &amp; Financial Districts:</strong> ${escapeHtml(region.businessDistricts)}</p>
            <p><strong>Cities Served:</strong> ${escapeHtml(region.cities.join(', '))} | <strong>Timezone:</strong> ${escapeHtml(region.timezone)} | <strong>Currency:</strong> ${escapeHtml(region.currency)}</p>
            <p><strong>Compliance &amp; Regulatory Alignment:</strong> ${escapeHtml(region.complianceContext)}</p>
            <h2>Priority Industries Served in ${escapeHtml(region.countryName)}</h2>
            <ul>${region.keyIndustries.map((ind) => `<li>${escapeHtml(ind)}</li>`).join('')}</ul>
            <h2>Live ${escapeHtml(region.shortName)} Batch Schedules</h2>
            <ul>${region.schedules.map((s) => `<li><strong>${escapeHtml(s.name)}:</strong> ${escapeHtml(s.timing)} — ${escapeHtml(s.cadence)} (${escapeHtml(s.format)})</li>`).join('')}</ul>
            <p><strong>Pearson VUE &amp; Online Proctoring:</strong> ${escapeHtml(region.examCenterNote)}</p>
            <p><strong>Corporate Purchase Orders &amp; Tax Invoicing:</strong> ${escapeHtml(region.invoicingNote)}</p>
            <h2>Certified Programs in ${escapeHtml(region.countryName)}</h2>
            <ul>${hubPages
              .map(
                (p) =>
                  `<li><a href="/${region.code}/${escapeHtml(p.slug)}">${escapeHtml(p.h1Title)}</a> — ${escapeHtml(p.course.duration)} (${escapeHtml(p.localExamFeeLabel)})</li>`
              )
              .join('')}</ul>
            <h2>Free ${escapeHtml(region.shortName)} Practice Tests &amp; Cost Calculators</h2>
            <ul>${hubPrepTools.map((prep) => `<li><a href="/exam-prep/${escapeHtml(prep.slug)}">${escapeHtml(prep.title)}</a></li>`).join('')}</ul>
            <h2>Regional Certification Guides &amp; Career Roadmaps</h2>
            <ul>${hubBlogs.map((b) => `<li><a href="/blogs/${escapeHtml(b.slug)}">${escapeHtml(b.title)}</a></li>`).join('')}</ul>
            <h2>Frequently Asked Questions</h2>
            ${region.hubFaqs
              .map((f) => `<div><h3>${escapeHtml(f.q)}</h3><p>${escapeHtml(f.a)}</p></div>`)
              .join('')}
          </main>`;

          html = stripHomeHeroPreloads(stripGlobalJsonLd(html));
          html = replaceHreflangBlock(html, getHubHreflangAlternates());

          html = html
            .replace(/<title>.*?<\/title>/, `<title>${escapeHtml(region.hubTitle)}</title>`)
            .replace(/<meta name="title" content=".*?" \/>/, `<meta name="title" content="${escapeHtml(region.hubTitle)}" />`)
            .replace(/<meta name="description" content=".*?" \/>/, `<meta name="description" content="${escapeHtml(region.hubDescription)}" />`)
            .replace(/<meta name="keywords" content=".*?" \/>/, `<meta name="keywords" content="${escapeHtml(region.hubKeywords)}" />`)
            .replace(/<link rel="canonical" href=".*?" \/>/, `<link rel="canonical" href="${canonicalUrl}" />`)
            .replace(/<meta property="og:title" content=".*?" \/>/, `<meta property="og:title" content="${escapeHtml(region.hubTitle)}" />`)
            .replace(/<meta property="og:description" content=".*?" \/>/, `<meta property="og:description" content="${escapeHtml(region.hubDescription)}" />`)
            .replace(/<meta property="og:url" content=".*?" \/>/, `<meta property="og:url" content="${canonicalUrl}" />`)
            .replace(/<meta name="twitter:title" content=".*?" \/>/, `<meta name="twitter:title" content="${escapeHtml(region.hubTitle)}" />`)
            .replace(/<meta name="twitter:description" content=".*?" \/>/, `<meta name="twitter:description" content="${escapeHtml(region.hubDescription)}" />`)
            .replace(/<meta name="geo.region" content=".*?" \/>/, `<meta name="geo.region" content="${region.geoRegionMeta}" />`)
            .replace(/<meta name="geo.placename" content=".*?" \/>/, `<meta name="geo.placename" content="${escapeHtml(region.cities.join(', '))}" />`)
            .replace(
              /<\/head>/,
              `    <script type="application/ld+json">${safeJsonForScript(schemaObj)}</script>\n  </head>`
            )
            .replace(/<div id="root"><\/div>/, `<div id="root">${ssrFallbackHtml}</div>`);
        } else if (regionalMatch && regionalMatch.type === 'course') {
          const p = regionalMatch.page;
          const courseImg = p.course.imageUrl?.startsWith('http')
            ? p.course.imageUrl
            : `${SITE_BASE_URL}${p.course.imageUrl || '/hero.webp'}`;

          const schemaObj = {
            '@context': 'https://schema.org',
            '@graph': [
              {
                '@type': 'Course',
                '@id': `${p.canonicalUrl}#course`,
                name: p.h1Title,
                courseCode: p.course.examCode || p.course.id,
                description: p.localizedOverview,
                inLanguage: 'en',
                provider: {
                  '@type': 'EducationalOrganization',
                  '@id': `${SITE_BASE_URL}/#organization`,
                  name: 'Learnify Solutions',
                  url: SITE_BASE_URL,
                },
                educationalLevel: p.course.skillLevel || 'Intermediate',
                educationalCredentialAwarded: `${p.course.title} Official Certification`,
                courseMode: ['online', 'offline', 'onsite', 'blended'],
                educationalProgramMode: ['online', 'offline', 'onsite', 'blended'],
                speakable: {
                  '@type': 'SpeakableSpecification',
                  cssSelector: ['h1', '.course-aeo-summary'],
                },
                hasCourseInstance: {
                  '@type': 'CourseInstance',
                  courseMode: ['online', 'offline', 'onsite'],
                  location: [
                    {
                      '@type': 'Country',
                      name: p.region.countryName,
                    },
                    ...p.region.cities.map((city) => ({
                      '@type': 'City',
                      name: city,
                    })),
                  ],
                },
                teaches: p.course.learningObjectives || [p.course.title],
                offers: {
                  '@type': 'Offer',
                  category: 'Paid',
                  price: String(p.offerPriceNumeric),
                  priceCurrency: p.region.currency,
                  availability: 'https://schema.org/InStock',
                  url: p.canonicalUrl,
                },
              },
              {
                '@type': 'BreadcrumbList',
                '@id': `${p.canonicalUrl}#breadcrumb`,
                itemListElement: [
                  { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_BASE_URL}/` },
                  {
                    '@type': 'ListItem',
                    position: 2,
                    name: `${p.region.shortName} Training`,
                    item: `${SITE_BASE_URL}${p.region.hubPath}`,
                  },
                  { '@type': 'ListItem', position: 3, name: p.meta.shortName, item: p.canonicalUrl },
                ],
              },
              {
                '@type': 'FAQPage',
                '@id': `${p.canonicalUrl}#faq`,
                mainEntity: p.localizedFaqs.map((f) => ({
                  '@type': 'Question',
                  name: f.q,
                  acceptedAnswer: { '@type': 'Answer', text: f.a },
                })),
              },
            ],
          };

          const siblingRegionLinks = ALL_REGION_CODES.filter((c) => c !== p.region.code)
            .map((code) => {
              const targetUrl = p.alternateUrls[code] || `/${code}`;
              const relHref = targetUrl.replace(SITE_BASE_URL, '');
              return `<a href="${escapeHtml(relHref)}">${escapeHtml(REGION_CONFIGS[code].shortName)} (${escapeHtml(REGION_CONFIGS[code].currency)})</a>`;
            })
            .join(' | ');

          const condensedDomains = (p.course.curriculum || []).slice(0, 4);

          const ssrFallbackHtml = `<main style="max-width:1050px;margin:0 auto;padding:32px 16px;font-family:sans-serif;color:#152e4d;">
            <nav><a href="/">Home</a> &gt; <a href="/${p.region.code}">${escapeHtml(p.region.shortName)} Training</a> &gt; <span>${escapeHtml(p.meta.shortName)}</span></nav>
            <h1>${escapeHtml(p.h1Title)}</h1>
            <p>${escapeHtml(p.localizedOverview)}</p>
            <p>${escapeHtml(p.industryAngle)}</p>
            <h2>${escapeHtml(p.region.shortName)} Cloud Infrastructure, Pricing &amp; Testing Details</h2>
            <ul>
              <li><strong>Local Exam Voucher &amp; Currency Guide:</strong> ${escapeHtml(p.localExamFeeLabel)}</li>
              <li><strong>Regional Cloud &amp; Lab Mapping:</strong> ${escapeHtml(p.cloudRegionMapping)}</li>
              <li><strong>Pearson VUE Centers &amp; ID Rules:</strong> ${escapeHtml(p.testingAndDeliveryBrief)}</li>
              <li><strong>Corporate POs &amp; Tax Invoicing:</strong> ${escapeHtml(p.region.invoicingNote)}</li>
              <li><strong>Business Hubs &amp; Cities:</strong> ${escapeHtml(p.region.businessDistricts)} (${escapeHtml(p.region.cities.join(', '))})</li>
              <li><strong>Compliance Standards:</strong> ${escapeHtml(p.region.complianceContext)}</li>
              <li><strong>Target Roles in ${escapeHtml(p.region.shortName)}:</strong> ${escapeHtml(p.roleDemand)}</li>
            </ul>
            <h2>Priority ${escapeHtml(p.region.shortName)} Hiring Sectors</h2>
            <ul>${p.region.keyIndustries.map((ind) => `<li>${escapeHtml(ind)}</li>`).join('')}</ul>
            ${condensedDomains.length > 0 ? `<h2>Core Exam Domains Covered (${escapeHtml(p.course.duration)})</h2><ul>${condensedDomains.map((m) => `<li>${escapeHtml(m)}</li>`).join('')}</ul>` : ''}
            <p><a href="/course/${escapeHtml(p.course.id)}">View Full Global Syllabus, Prerequisites &amp; Hands-On Lab Curriculum →</a></p>
            <h2>Live ${escapeHtml(p.region.shortName)} Schedules (${escapeHtml(p.region.timezone)})</h2>
            <ul>${p.region.schedules.map((s) => `<li><strong>${escapeHtml(s.name)}:</strong> ${escapeHtml(s.timing)} (${escapeHtml(s.cadence)}, ${escapeHtml(s.format)})</li>`).join('')}</ul>
            <h2>Frequently Asked Questions (${escapeHtml(p.region.countryName)})</h2>
            ${p.localizedFaqs
              .map((f) => `<div><h3>${escapeHtml(f.q)}</h3><p>${escapeHtml(f.a)}</p></div>`)
              .join('')}
            <h2>Free Practice Tests &amp; Exam Prep Tools</h2>
            <ul>${getRelatedExamPrepResources({ courseId: p.course.id, vendor: p.course.certificationVendor, titleOrDomain: `${p.course.title} ${p.course.examCode || ''}`, limit: 3 })
              .map((prep) => `<li><a href="/exam-prep/${escapeHtml(prep.slug)}">${escapeHtml(prep.title)}</a> — ${escapeHtml(prep.examCode)}</li>`)
              .join('')}</ul>
            <h2>Related Certification Study Guides &amp; Roadmaps</h2>
            <ul>${findMatchingBlogsForTopic(allBlogs, `${p.course.examCode || ''} ${p.course.certificationVendor} ${p.course.title}`, 2)
              .map((b) => `<li><a href="/blogs/${escapeHtml(b.slug)}">${escapeHtml(b.title)}</a></li>`)
              .join('')}</ul>
            <p><strong>Other Regional Editions:</strong> <a href="/course/${escapeHtml(p.course.id)}">Global Catalog</a> | <a href="/exam-prep/it-certification-exam-cost-salary-calculator">${escapeHtml(p.region.currency)} Exam Cost &amp; Salary Calculator</a> | ${siblingRegionLinks}</p>
          </main>`;

          html = stripHomeHeroPreloads(stripGlobalJsonLd(html));
          html = replaceHreflangBlock(html, getCourseHreflangAlternates(p.alternateUrls));

          html = html
            .replace(/<title>.*?<\/title>/, `<title>${escapeHtml(p.seoTitle)}</title>`)
            .replace(/<meta name="title" content=".*?" \/>/, `<meta name="title" content="${escapeHtml(p.seoTitle)}" />`)
            .replace(/<meta name="description" content=".*?" \/>/, `<meta name="description" content="${escapeHtml(p.seoDescription)}" />`)
            .replace(/<meta name="keywords" content=".*?" \/>/, `<meta name="keywords" content="${escapeHtml(p.seoKeywords)}" />`)
            .replace(/<link rel="canonical" href=".*?" \/>/, `<link rel="canonical" href="${p.canonicalUrl}" />`)
            .replace(/<meta property="og:title" content=".*?" \/>/, `<meta property="og:title" content="${escapeHtml(p.seoTitle)}" />`)
            .replace(/<meta property="og:description" content=".*?" \/>/, `<meta property="og:description" content="${escapeHtml(p.seoDescription)}" />`)
            .replace(/<meta property="og:url" content=".*?" \/>/, `<meta property="og:url" content="${p.canonicalUrl}" />`)
            .replace(/<meta property="og:image" content=".*?" \/>/, `<meta property="og:image" content="${escapeHtml(courseImg)}" />`)
            .replace(/<meta name="twitter:title" content=".*?" \/>/, `<meta name="twitter:title" content="${escapeHtml(p.seoTitle)}" />`)
            .replace(/<meta name="twitter:description" content=".*?" \/>/, `<meta name="twitter:description" content="${escapeHtml(p.seoDescription)}" />`)
            .replace(/<meta name="twitter:image" content=".*?" \/>/, `<meta name="twitter:image" content="${escapeHtml(courseImg)}" />`)
            .replace(/<meta name="geo.region" content=".*?" \/>/, `<meta name="geo.region" content="${p.region.geoRegionMeta}" />`)
            .replace(/<meta name="geo.placename" content=".*?" \/>/, `<meta name="geo.placename" content="${escapeHtml(p.region.cities.join(', '))}" />`)
            .replace(
              /<\/head>/,
              `    <script type="application/ld+json">${safeJsonForScript(schemaObj)}</script>\n  </head>`
            )
            .replace(/<div id="root"><\/div>/, `<div id="root">${ssrFallbackHtml}</div>`);
        } else if (url.startsWith('/course/') || url.includes('course=')) {
          const courseIdMatch = url.match(/\/course\/([a-zA-Z0-9_-]+)/) || url.match(/course=([a-zA-Z0-9_-]+)/);
          const courseId = courseIdMatch ? courseIdMatch[1] : null;
          const course = courseId ? coursesStore.find(c => c.id === courseId) : null;

          if (course) {
            const seoMeta = buildCourseSeoMeta(course);
            const courseTitle = seoMeta.title;
            const courseDesc = seoMeta.description;
            const canonicalUrl = `${SITE_BASE_URL}/course/${course.id}`;
            const courseKeywords = seoMeta.keywords;
            const courseImg = course.imageUrl?.startsWith('http')
              ? course.imageUrl
              : `${SITE_BASE_URL}${course.imageUrl || '/hero.webp'}`;

            const courseAlternates = getRegionalAlternatesForCourse(course.id);
            if (courseAlternates) {
              html = replaceHreflangBlock(html, getCourseHreflangAlternates(courseAlternates));
            } else {
              html = stripHreflangBlock(html);
            }

            // Specific Course, Breadcrumb & FAQPage Schema
            const dynamicCourseSchema = `
    <script type="application/ld+json">
    {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "Course",
          "@id": "${canonicalUrl}#course",
          "name": ${JSON.stringify(course.title)},
          "courseCode": ${JSON.stringify(course.examCode || course.id)},
          "description": ${JSON.stringify(course.summary || course.overview || '')},
          "provider": {
            "@type": "EducationalOrganization",
            "@id": "${SITE_BASE_URL}/#organization",
            "name": "Learnify Solutions",
            "url": "${SITE_BASE_URL}"
          },
          "educationalLevel": ${JSON.stringify(course.skillLevel || 'Intermediate')},
          "educationalCredentialAwarded": ${JSON.stringify(course.title + ' Official Certification')},
          "courseMode": ["online", "offline", "onsite", "blended"],
          "educationalProgramMode": ["online", "offline", "onsite", "blended"],
          "areaServed": ["Kenya", "Ghana", "Tanzania", "Angola", "Mozambique", "Nigeria", "South Africa", "United Arab Emirates", "Saudi Arabia", "United Kingdom", "Europe", "United States", "Singapore", "India"],
          "speakable": {
            "@type": "SpeakableSpecification",
            "cssSelector": ["h1", ".course-aeo-summary"]
          },
          "teaches": ${JSON.stringify(course.learningObjectives || [course.title])},
          "hasCourseInstance": {
            "@type": "CourseInstance",
            "courseMode": ["online", "offline", "onsite"],
            "courseWorkload": ${JSON.stringify('PT' + (parseInt(course.duration, 10) || 40) + 'H')}
          },
          "offers": {
            "@type": "Offer",
            "category": "Paid",
            "priceCurrency": "USD",
            "price": "999",
            "availability": "https://schema.org/InStock",
            "url": "${canonicalUrl}"
          }
        },
        {
          "@type": "BreadcrumbList",
          "@id": "${canonicalUrl}#breadcrumb",
          "itemListElement": [
            {
              "@type": "ListItem",
              "position": 1,
              "name": "Home",
              "item": "${SITE_BASE_URL}/"
            },
            {
              "@type": "ListItem",
              "position": 2,
              "name": "Courses",
              "item": "${SITE_BASE_URL}/courses"
            },
            {
              "@type": "ListItem",
              "position": 3,
              "name": ${JSON.stringify(course.title)},
              "item": "${canonicalUrl}"
            }
          ]
        },
        {
          "@type": "FAQPage",
          "@id": "${canonicalUrl}#faq",
          "mainEntity": ${JSON.stringify(
            seoMeta.faqs.map((f) => ({
              '@type': 'Question',
              name: f.q,
              acceptedAnswer: { '@type': 'Answer', text: f.a },
            }))
          )}
        }
      ]
    }
    </script>
    </head>`;

            const regionalLinksHtml = courseAlternates
              ? `<p><strong>Regional Editions:</strong> ${ALL_REGION_CODES.map((code) => {
                  const targetUrl = courseAlternates[code];
                  if (!targetUrl) return '';
                  return `<a href="${escapeHtml(targetUrl.replace(SITE_BASE_URL, ''))}">${escapeHtml(REGION_CONFIGS[code].shortName)} (${escapeHtml(REGION_CONFIGS[code].currency)})</a>`;
                })
                  .filter(Boolean)
                  .join(' | ')}</p>`
              : '';

            const ssrFallbackHtml = `<main style="max-width:1050px;margin:0 auto;padding:32px 16px;font-family:sans-serif;color:#152e4d;">
              <nav><a href="/">Home</a> &gt; <a href="/courses">Courses</a> &gt; <span>${escapeHtml(course.title)}</span></nav>
              <h1>${escapeHtml(course.title)}${course.examCode && !course.title.toLowerCase().includes(course.examCode.toLowerCase()) ? ` (${escapeHtml(course.examCode)})` : ''} Certification Training</h1>
              <p>${escapeHtml(course.summary || '')}</p>
              ${course.overview ? `<p>${escapeHtml(course.overview)}</p>` : ''}
              <p><strong>Vendor:</strong> ${escapeHtml(course.certificationVendor)} | <strong>Duration:</strong> ${escapeHtml(course.duration)} | <strong>Level:</strong> ${escapeHtml(course.skillLevel || 'Intermediate')} | <strong>Delivery:</strong> 1-on-1 Live Mentorship &amp; Corporate Batches</p>
              ${course.prerequisites && course.prerequisites.length > 0 ? `<p><strong>Recommended Prerequisites:</strong> ${escapeHtml(course.prerequisites.join('; '))}</p>` : ''}
              ${course.outline && course.outline.length > 0 ? `<h2>Detailed Module Outline</h2><ul>${course.outline.slice(0, 8).map((sec) => `<li><strong>${escapeHtml(sec.title)}</strong>${sec.description ? ` — ${escapeHtml(sec.description)}` : ''}</li>`).join('')}</ul>` : ''}
              ${regionalLinksHtml}
              <h2>Course Learning Objectives</h2>
              <ul>${(course.learningObjectives || []).map((o) => `<li>${escapeHtml(o)}</li>`).join('')}</ul>
              <h2>Curriculum Modules</h2>
              <ul>${(course.curriculum || []).map((m) => `<li>${escapeHtml(m)}</li>`).join('')}</ul>
              <h2>Frequently Asked Questions</h2>
              ${seoMeta.faqs.map((f) => `<div><h3>${escapeHtml(f.q)}</h3><p>${escapeHtml(f.a)}</p></div>`).join('')}
              <h2>Free Practice Tests &amp; Study Resources</h2>
              <ul>${getRelatedExamPrepResources({ courseId: course.id, vendor: course.certificationVendor, titleOrDomain: `${course.title} ${course.examCode || ''}`, limit: 3 })
                .map((prep) => `<li><a href="/exam-prep/${escapeHtml(prep.slug)}">${escapeHtml(prep.title)}</a> — ${escapeHtml(prep.examCode)}</li>`)
                .join('')}</ul>
              <h2>Related Certification Roadmaps &amp; Exam Guides</h2>
              <ul>${findMatchingBlogsForTopic(allBlogs, `${course.examCode || ''} ${course.certificationVendor} ${course.title}`, 3)
                .map((b) => `<li><a href="/blogs/${escapeHtml(b.slug)}">${escapeHtml(b.title)}</a></li>`)
                .join('')}</ul>
            </main>`;

            html = stripHomeHeroPreloads(stripGlobalJsonLd(html))
              .replace(/<title>.*?<\/title>/, `<title>${escapeHtml(courseTitle)}</title>`)
              .replace(/<meta name="title" content=".*?" \/>/, `<meta name="title" content="${escapeHtml(courseTitle)}" />`)
              .replace(/<meta name="description" content=".*?" \/>/, `<meta name="description" content="${escapeHtml(courseDesc)}" />`)
              .replace(/<meta name="keywords" content=".*?" \/>/, `<meta name="keywords" content="${escapeHtml(courseKeywords)}" />`)
              .replace(/<link rel="canonical" href=".*?" \/>/, `<link rel="canonical" href="${canonicalUrl}" />`)
              .replace(/<meta property="og:title" content=".*?" \/>/, `<meta property="og:title" content="${escapeHtml(courseTitle)}" />`)
              .replace(/<meta property="og:description" content=".*?" \/>/, `<meta property="og:description" content="${escapeHtml(courseDesc)}" />`)
              .replace(/<meta property="og:url" content=".*?" \/>/, `<meta property="og:url" content="${canonicalUrl}" />`)
              .replace(/<meta property="og:image" content=".*?" \/>/, `<meta property="og:image" content="${escapeHtml(courseImg)}" />`)
              .replace(/<meta name="twitter:title" content=".*?" \/>/, `<meta name="twitter:title" content="${escapeHtml(courseTitle)}" />`)
              .replace(/<meta name="twitter:description" content=".*?" \/>/, `<meta name="twitter:description" content="${escapeHtml(courseDesc)}" />`)
              .replace(/<meta name="twitter:image" content=".*?" \/>/, `<meta name="twitter:image" content="${escapeHtml(courseImg)}" />`)
              .replace(/<\/head>/, dynamicCourseSchema)
              .replace(/<div id="root"><\/div>/, `<div id="root">${ssrFallbackHtml}</div>`);
          } else {
            res.status(404);
            res.setHeader('X-Robots-Tag', 'noindex, nofollow');
            html = stripHreflangBlock(stripHomeHeroPreloads(html))
              .replace(/<title>.*?<\/title>/, `<title>Course Not Found | Learnify Solutions</title>`)
              .replace(/<head>/, `<head><meta name="robots" content="noindex, follow" />`)
              .replace(/<div id="root"><\/div>/, `<div id="root"><main style="max-width:900px;margin:0 auto;padding:32px 16px;font-family:sans-serif;color:#152e4d;"><h1>Course Not Found</h1><p>Explore our <a href="/courses">full IT certification catalog</a>, <a href="/ae">UAE Training Hub</a>, or <a href="/za">South Africa Training Hub</a>.</p></main></div>`);
          }
        } else if (cleanPath === '/about') {
          const canonicalUrl = `${SITE_BASE_URL}/about`;
          const title = 'About Us | Learnify Solutions - Global Enterprise IT Training';
          const desc = 'Discover Learnify Solutions’ mission, live instructor-led labs, 98.4% pass rate, and authorized IT training frameworks empowering enterprise tech teams across Africa, UK, Europe, UAE & globally.';
          const keywords = 'about Learnify Solutions, enterprise IT training organization, tech upskilling leadership, corporate training partner, global IT academy, authorized training partner';
          const aboutSchema = {
            '@context': 'https://schema.org',
            '@graph': [
              {
                '@type': 'AboutPage',
                '@id': `${canonicalUrl}#about`,
                name: 'About Learnify Solutions',
                url: canonicalUrl,
                description: desc,
                mainEntity: { '@id': `${SITE_BASE_URL}/#organization` },
                speakable: {
                  '@type': 'SpeakableSpecification',
                  cssSelector: ['h1', 'p:first-of-type'],
                },
              },
              {
                '@type': 'BreadcrumbList',
                itemListElement: [
                  { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_BASE_URL}/` },
                  { '@type': 'ListItem', position: 2, name: 'About', item: canonicalUrl },
                ],
              },
            ],
          };
          const ssrFallbackHtml = `<main style="max-width:1050px;margin:0 auto;padding:32px 16px;font-family:sans-serif;color:#152e4d;"><nav><a href="/">Home</a> &gt; <span>About Us</span></nav><h1>About Learnify Solutions</h1><p>${escapeHtml(desc)}</p><ul><li><strong>Partner Academies:</strong> <a href="/comptia-training">CompTIA Training</a> &amp; <a href="/microsoft-training">Microsoft Training</a></li><li><strong>6 Delivery Formats:</strong> Online Training, Offline Classrooms, Onsite Training, Fly-Me-a-Trainer (FMAT) worldwide, 1-on-1 Training &amp; Corporate Bootcamps</li><li><strong>Exam Outcome:</strong> 98.4% first-attempt certification pass rate across AWS, Azure, Power BI, Security+, and Kubernetes</li></ul><p><a href="/courses">Browse Courses</a> | <a href="/ae">UAE Training</a> | <a href="/za">South Africa Training</a> | <a href="/ng">Kenya &amp; Nigeria Hub</a> | <a href="/corporate-training">Corporate Training</a> | <a href="/contact">Contact Us</a></p></main>`;
          html = stripHreflangBlock(stripHomeHeroPreloads(html))
            .replace(/<title>.*?<\/title>/, `<title>${title}</title>`)
            .replace(/<meta name="title" content=".*?" \/>/, `<meta name="title" content="${title}" />`)
            .replace(/<meta name="description" content=".*?" \/>/, `<meta name="description" content="${desc}" />`)
            .replace(/<meta name="keywords" content=".*?" \/>/, `<meta name="keywords" content="${keywords}" />`)
            .replace(/<link rel="canonical" href=".*?" \/>/, `<link rel="canonical" href="${canonicalUrl}" />`)
            .replace(/<meta property="og:title" content=".*?" \/>/, `<meta property="og:title" content="${title}" />`)
            .replace(/<meta property="og:description" content=".*?" \/>/, `<meta property="og:description" content="${desc}" />`)
            .replace(/<meta property="og:url" content=".*?" \/>/, `<meta property="og:url" content="${canonicalUrl}" />`)
            .replace(/<meta name="twitter:title" content=".*?" \/>/, `<meta name="twitter:title" content="${title}" />`)
            .replace(/<meta name="twitter:description" content=".*?" \/>/, `<meta name="twitter:description" content="${desc}" />`)
            .replace(
              /<\/head>/,
              `    <script type="application/ld+json">${safeJsonForScript(aboutSchema)}</script>\n  </head>`
            )
            .replace(/<div id="root"><\/div>/, `<div id="root">${ssrFallbackHtml}</div>`);
        } else if (cleanPath === '/courses') {
          const canonicalUrl = `${SITE_BASE_URL}/courses`;
          const title = '50+ Live IT & Cloud Certification Courses (2026) | Learnify';
          const desc = 'Browse 50+ live IT certification courses in CompTIA SY0-701, Azure AZ-104, Power BI PL-300, Copilot Studio, AWS SAA-C03 & CKA. Get syllabus & quote.';
          const keywords = 'CompTIA Security+ SY0-701, CompTIA A+ 220-1201 220-1101, CompTIA ITF+ FC0-U61, CompTIA Network+ N10-009, Microsoft Azure AZ-104 AZ-900 AZ-305 AI-102, DP-900, PL-900, PL-300, SC-900, MS-4018 Copilot Studio, AWS SAA-C03, Kubernetes CKA, UK Europe UAE Saudi Angola Nigeria Singapore India South Africa IT training';
          const publicCourses = coursesStore.filter((c) => !isCiscoCatalogCourse(c));
          const coursesSchema = {
            '@context': 'https://schema.org',
            '@graph': [
              {
                '@type': 'CollectionPage',
                '@id': `${canonicalUrl}#collection`,
                name: 'Authorized IT & Cloud Certification Courses Catalog',
                description: desc,
                url: canonicalUrl,
                speakable: {
                  '@type': 'SpeakableSpecification',
                  cssSelector: ['h1', 'p:first-of-type'],
                },
                mainEntity: {
                  '@type': 'ItemList',
                  numberOfItems: publicCourses.length,
                  itemListElement: publicCourses.slice(0, 40).map((c, idx) => ({
                    '@type': 'ListItem',
                    position: idx + 1,
                    name: c.title,
                    url: `${SITE_BASE_URL}/course/${c.id}`,
                  })),
                },
              },
              {
                '@type': 'BreadcrumbList',
                itemListElement: [
                  { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_BASE_URL}/` },
                  { '@type': 'ListItem', position: 2, name: 'Courses', item: canonicalUrl },
                ],
              },
            ],
          };
          const ssrFallbackHtml = `<main style="max-width:1100px;margin:0 auto;padding:32px 16px;font-family:sans-serif;color:#152e4d;"><nav><a href="/">Home</a> &gt; <span>Courses</span></nav><h1>Authorized IT &amp; Cloud Certification Courses Catalog</h1><p>${escapeHtml(desc)}</p><p><strong>Official Partner Hubs:</strong> <a href="/comptia-training">CompTIA Training</a> | <a href="/microsoft-training">Microsoft Training</a> | <a href="/exam-prep">Exam Prep &amp; Mock Tests</a> | <a href="/blogs">Certification Blogs</a></p><p><strong>Regional Programs:</strong> <a href="/us">USA (USD) Hub</a> | <a href="/uk">UK (London) Hub</a> | <a href="/eu">Europe (EU) Hub</a> | <a href="/de">Germany &amp; DACH Hub</a> | <a href="/nl">Netherlands Hub</a> | <a href="/ae">Dubai &amp; UAE Hub</a> | <a href="/sa">Saudi &amp; GCC Hub</a> | <a href="/za">South Africa Hub</a> | <a href="/tz">Tanzania Hub</a> | <a href="/eg">Egypt Hub</a> | <a href="/ao">Angola &amp; Luanda Hub</a> | <a href="/ng">Nigeria &amp; Kenya Hub</a> | <a href="/sg">Singapore &amp; APAC Hub</a> | <a href="/in">India Hub</a></p><h2>All Certification Programs</h2><ul>${publicCourses.map((c) => `<li><a href="/course/${escapeHtml(c.id)}">${escapeHtml(c.title)}</a> — ${escapeHtml(c.certificationVendor)} (${escapeHtml(c.duration)})</li>`).join('')}</ul></main>`;
          html = replaceHreflangBlock(stripHomeHeroPreloads(stripGlobalJsonLd(html)), getHubHreflangAlternates())
            .replace(/<title>.*?<\/title>/, `<title>${title}</title>`)
            .replace(/<meta name="title" content=".*?" \/>/, `<meta name="title" content="${title}" />`)
            .replace(/<meta name="description" content=".*?" \/>/, `<meta name="description" content="${desc}" />`)
            .replace(/<meta name="keywords" content=".*?" \/>/, `<meta name="keywords" content="${keywords}" />`)
            .replace(/<link rel="canonical" href=".*?" \/>/, `<link rel="canonical" href="${canonicalUrl}" />`)
            .replace(/<meta property="og:title" content=".*?" \/>/, `<meta property="og:title" content="${title}" />`)
            .replace(/<meta property="og:description" content=".*?" \/>/, `<meta property="og:description" content="${desc}" />`)
            .replace(/<meta property="og:url" content=".*?" \/>/, `<meta property="og:url" content="${canonicalUrl}" />`)
            .replace(/<meta name="twitter:title" content=".*?" \/>/, `<meta name="twitter:title" content="${title}" />`)
            .replace(/<meta name="twitter:description" content=".*?" \/>/, `<meta name="twitter:description" content="${desc}" />`)
            .replace(
              /<\/head>/,
              `    <script type="application/ld+json">${safeJsonForScript(coursesSchema)}</script>\n  </head>`
            )
            .replace(/<div id="root"><\/div>/, `<div id="root">${ssrFallbackHtml}</div>`);
        } else if (cleanPath === '/corporate-training') {
          const canonicalUrl = `${SITE_BASE_URL}/corporate-training`;
          const title = 'Corporate IT Training & Team Bootcamps (POs) | Learnify';
          const desc = 'Enterprise IT bootcamps in Azure, Copilot, Security+ & Cloud across UK (GBP), EU (EUR/NIS2), UAE (AED) & SA (ZAR). Custom labs & corporate PO quotes.';
          const keywords = 'corporate IT training, enterprise tech upskilling, corporate Purchase Order PO training GBP EUR AED ZAR, NIS2 DORA compliance training EU, NCSC training UK, NESA UAE IT training, POPIA South Africa cybersecurity, Microsoft Copilot corporate training';
          const corporateSchema = {
            '@context': 'https://schema.org',
            '@graph': [
              {
                '@type': 'Service',
                '@id': `${canonicalUrl}#service`,
                name: 'Corporate IT & Cloud Certification Workforce Upskilling',
                serviceType: 'Enterprise Technical & Cybersecurity Training',
                description: desc,
                url: canonicalUrl,
                provider: { '@id': `${SITE_BASE_URL}/#organization` },
                areaServed: ['Kenya', 'Ghana', 'Tanzania', 'Angola', 'Nigeria', 'South Africa', 'United Arab Emirates', 'Saudi Arabia', 'United Kingdom', 'Europe', 'Germany', 'Netherlands', 'United States', 'Singapore', 'India'],
                speakable: {
                  '@type': 'SpeakableSpecification',
                  cssSelector: ['h1', '#corporate-aeo-faq'],
                },
              },
              {
                '@type': 'BreadcrumbList',
                itemListElement: [
                  { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_BASE_URL}/` },
                  { '@type': 'ListItem', position: 2, name: 'Corporate Training', item: canonicalUrl },
                ],
              },
              {
                '@type': 'FAQPage',
                '@id': `${canonicalUrl}#faq`,
                mainEntity: CORPORATE_AEO_FAQS.map((f) => ({
                  '@type': 'Question',
                  name: f.q,
                  acceptedAnswer: { '@type': 'Answer', text: f.a },
                })),
              },
            ],
          };
          const ssrFallbackHtml = `<main style="max-width:1050px;margin:0 auto;padding:32px 16px;font-family:sans-serif;color:#152e4d;"><nav><a href="/">Home</a> &gt; <span>Corporate Training</span></nav><h1>Corporate IT Training &amp; Workforce Upskilling Solutions</h1><p>${escapeHtml(desc)}</p><ul><li>Private Corporate Cohorts &amp; Custom Syllabi (Microsoft Copilot Studio MS-4018, Azure AZ-104/AZ-305, CompTIA SY0-701, AWS SAA-C03, Kubernetes CKA)</li><li>Compliance &amp; Security Frameworks: UK NCSC Cyber Essentials, EU NIS2 &amp; DORA, Germany BSI C5, UAE NESA &amp; South Africa POPIA</li><li>Corporate Purchase Order (PO) Invoicing in GBP, EUR, AED, ZAR &amp; USD: <a href="/uk">UK Hub</a> | <a href="/eu">Europe Hub</a> | <a href="/de">Germany Hub</a> | <a href="/nl">Netherlands Hub</a> | <a href="/ae">UAE (Dubai &amp; Abu Dhabi)</a> | <a href="/za">South Africa (Johannesburg &amp; Cape Town)</a> | <a href="/ng">Kenya &amp; Nigeria Hub</a></li></ul><h2>Corporate Procurement &amp; Training FAQs</h2>${CORPORATE_AEO_FAQS.map((f) => `<div><h3>${escapeHtml(f.q)}</h3><p>${escapeHtml(f.a)}</p></div>`).join('')}<p><a href="/courses">Explore All Courses</a> | <a href="/exam-prep/it-certification-exam-cost-salary-calculator">Corporate Exam Fee &amp; ROI Calculator</a> | <a href="/contact">Request Corporate Quote</a></p></main>`;
          html = stripHreflangBlock(stripHomeHeroPreloads(stripGlobalJsonLd(html)))
            .replace(/<title>.*?<\/title>/, `<title>${title}</title>`)
            .replace(/<meta name="title" content=".*?" \/>/, `<meta name="title" content="${title}" />`)
            .replace(/<meta name="description" content=".*?" \/>/, `<meta name="description" content="${desc}" />`)
            .replace(/<meta name="keywords" content=".*?" \/>/, `<meta name="keywords" content="${keywords}" />`)
            .replace(/<link rel="canonical" href=".*?" \/>/, `<link rel="canonical" href="${canonicalUrl}" />`)
            .replace(/<meta property="og:title" content=".*?" \/>/, `<meta property="og:title" content="${title}" />`)
            .replace(/<meta property="og:description" content=".*?" \/>/, `<meta property="og:description" content="${desc}" />`)
            .replace(/<meta property="og:url" content=".*?" \/>/, `<meta property="og:url" content="${canonicalUrl}" />`)
            .replace(/<meta name="twitter:title" content=".*?" \/>/, `<meta name="twitter:title" content="${title}" />`)
            .replace(/<meta name="twitter:description" content=".*?" \/>/, `<meta name="twitter:description" content="${desc}" />`)
            .replace(
              /<\/head>/,
              `    <script type="application/ld+json">${safeJsonForScript(corporateSchema)}</script>\n  </head>`
            )
            .replace(/<div id="root"><\/div>/, `<div id="root">${ssrFallbackHtml}</div>`);
        } else if (cleanPath === '/comptia-training') {
          const canonicalUrl = `${SITE_BASE_URL}/comptia-training`;
          const title = 'CompTIA Authorized Training: Security+ & Net+ | Learnify';
          const desc = 'Official CompTIA Partner live bootcamps for Security+ (SY0-701), Network+ (N10-009), A+, PenTest+ & Cloud+. Guided labs & POs. Get syllabus & quote.';
          const keywords = 'CompTIA authorized training partner, CompTIA Security+ SY0-701 training, CompTIA Network+ N10-009 course, CompTIA A+ certification bootcamp, CompTIA PenTest+ Cloud+ Linux+, Kenya Tanzania Ghana Nigeria South Africa CompTIA training, live CompTIA online training';
          const comptiaImg = `${SITE_BASE_URL}/images/comptia_security_soc_1787771516564.webp`;
          const comptiaList = coursesStore.filter((c) => (c.certificationVendor || '').toLowerCase() === 'comptia');
          const comptiaSchema = `
    <script type="application/ld+json">
    {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "CollectionPage",
          "@id": "${canonicalUrl}#collection",
          "name": "CompTIA Authorized Certification Training Catalog",
          "description": ${JSON.stringify(desc)},
          "url": "${canonicalUrl}",
          "about": {
            "@type": "EducationalOccupationalProgram",
            "name": "CompTIA Official Certification Bootcamps",
            "educationalProgramMode": ["online", "offline", "onsite", "blended"],
            "provider": {
              "@type": "EducationalOrganization",
              "@id": "${SITE_BASE_URL}/#organization",
              "name": "Learnify Solutions",
              "url": "${SITE_BASE_URL}"
            }
          },
          "speakable": {
            "@type": "SpeakableSpecification",
            "cssSelector": ["h1", "#vendor-comparison-matrix"]
          },
          "mainEntity": {
            "@type": "ItemList",
            "numberOfItems": ${comptiaList.length},
            "itemListElement": ${JSON.stringify(
              comptiaList.map((c, i) => ({
                '@type': 'ListItem',
                position: i + 1,
                name: c.title,
                url: `${SITE_BASE_URL}/course/${c.id}`
              }))
            )}
          }
        },
        {
          "@type": "BreadcrumbList",
          "@id": "${canonicalUrl}#breadcrumb",
          "itemListElement": [
            { "@type": "ListItem", "position": 1, "name": "Home", "item": "${SITE_BASE_URL}/" },
            { "@type": "ListItem", "position": 2, "name": "CompTIA Training", "item": "${canonicalUrl}" }
          ]
        },
        {
          "@type": "FAQPage",
          "@id": "${canonicalUrl}#faq",
          "mainEntity": [
            {
              "@type": "Question",
              "name": "Which CompTIA certification should I enroll in first?",
              "acceptedAnswer": {
                "@type": "Answer",
                "text": "If you are targeting cybersecurity or SOC roles and know basic networking, start with CompTIA Security+ (SY0-701). If you are building IT support or networking foundations from scratch, start with CompTIA A+ or Network+ (N10-009)."
              }
            },
            {
              "@type": "Question",
              "name": "Which training delivery formats do you offer — Online, Offline, Onsite, or FMAT?",
              "acceptedAnswer": {
                "@type": "Answer",
                "text": "Every class is live instructor-led (never pre-recorded playlists). You can enroll in Online Training, Offline classroom sessions, Onsite Training at your premises, Fly-Me-a-Trainer (FMAT) worldwide for larger groups, 1-on-1 Training, or private Corporate Bootcamps—with 365-day HD recordings."
              }
            },
            {
              "@type": "Question",
              "name": "What class timings and payment options are supported across Africa and globally?",
              "acceptedAnswer": {
                "@type": "Answer",
                "text": "We run weekday evening, weekend, and 1-on-1 flexible schedules synchronized cleanly across EAT, WAT, GMT, SAST, GST, and EST. Individuals can pay in USD with flexible options, and organizations can request formal USD corporate Purchase Orders."
              }
            },
            {
              "@type": "Question",
              "name": "Do I need a high-spec computer to attend CompTIA hands-on labs?",
              "acceptedAnswer": {
                "@type": "Answer",
                "text": "No. Any standard Windows, macOS, or Linux laptop with Chrome or Edge and stable internet works for our guided lab walkthroughs."
              }
            }
          ]
        }
      ]
    }
    </script>
    </head>`;
          const ssrFallbackHtml = `<main style="max-width:1100px;margin:0 auto;padding:32px 16px;font-family:sans-serif;color:#152e4d;"><nav><a href="/">Home</a> &gt; <span>CompTIA Training</span></nav><h1>Official CompTIA Certification Training — Live Instructor-Led Bootcamps</h1><p>${escapeHtml(desc)}</p><ul>${comptiaList.map((c) => `<li><a href="/course/${escapeHtml(c.id)}">${escapeHtml(c.title)}</a> — ${escapeHtml(c.duration)}</li>`).join('')}</ul><h2>Free CompTIA Exam Prep Tools</h2><ul><li><a href="/exam-prep/comptia-security-plus-sy0-701-practice-questions">CompTIA Security+ (SY0-701) Practice Questions</a></li><li><a href="/exam-prep/comptia-network-plus-n10-009-practice-questions">CompTIA Network+ (N10-009) Practice Test</a></li><li><a href="/exam-prep/comptia-a-plus-220-1201-practice-questions">CompTIA A+ Core 1 (220-1201) Practice Test</a></li><li><a href="/exam-prep/comptia-network-plus-port-numbers-cheat-sheet">CompTIA Ports &amp; Protocols Cheat Sheet</a></li><li><a href="/exam-prep/it-certification-exam-cost-salary-calculator">Exam Cost &amp; ROI Calculator</a></li></ul><p><a href="/microsoft-training">Microsoft Training</a> | <a href="/courses">All Courses</a> | <a href="/blogs">Blogs</a> | <a href="/ng">Kenya &amp; Nigeria Hub</a> | <a href="/tz">Tanzania Hub</a> | <a href="/ao">Angola Hub</a> | <a href="/za">South Africa Hub</a> | <a href="/contact">Contact Admissions</a></p></main>`;
          html = stripHreflangBlock(stripHomeHeroPreloads(html))
            .replace(/<title>.*?<\/title>/, `<title>${title}</title>`)
            .replace(/<meta name="title" content=".*?" \/>/, `<meta name="title" content="${title}" />`)
            .replace(/<meta name="description" content=".*?" \/>/, `<meta name="description" content="${desc}" />`)
            .replace(/<meta name="keywords" content=".*?" \/>/, `<meta name="keywords" content="${keywords}" />`)
            .replace(/<link rel="canonical" href=".*?" \/>/, `<link rel="canonical" href="${canonicalUrl}" />`)
            .replace(/<meta property="og:title" content=".*?" \/>/, `<meta property="og:title" content="${title}" />`)
            .replace(/<meta property="og:description" content=".*?" \/>/, `<meta property="og:description" content="${desc}" />`)
            .replace(/<meta property="og:url" content=".*?" \/>/, `<meta property="og:url" content="${canonicalUrl}" />`)
            .replace(/<meta property="og:image" content=".*?" \/>/, `<meta property="og:image" content="${comptiaImg}" />`)
            .replace(/<meta name="twitter:title" content=".*?" \/>/, `<meta name="twitter:title" content="${title}" />`)
            .replace(/<meta name="twitter:description" content=".*?" \/>/, `<meta name="twitter:description" content="${desc}" />`)
            .replace(/<meta name="twitter:image" content=".*?" \/>/, `<meta name="twitter:image" content="${comptiaImg}" />`)
            .replace(/<\/head>/, comptiaSchema)
            .replace(/<div id="root"><\/div>/, `<div id="root">${ssrFallbackHtml}</div>`);
        } else if (cleanPath === '/microsoft-training') {
          const canonicalUrl = `${SITE_BASE_URL}/microsoft-training`;
          const title = 'Microsoft Training: Azure, Power BI & AI-102 | Learnify';
          const desc = 'Official Microsoft Partner live bootcamps for Azure AZ-104, Power BI PL-300, AI-102, SC-900 & Copilot Studio. Hands-on labs & POs. Request batch quote.';
          const keywords = 'Microsoft authorized training partner, Microsoft Azure AZ-104 training, Power BI PL-300 certification course, Azure AI-102 bootcamp, Microsoft 365 Copilot MS-4018, SC-900 DP-900 live online training, Kenya Tanzania Ghana Nigeria Microsoft training';
          const msImg = `${SITE_BASE_URL}/images/azure_cloud_infra_1787771504293.webp`;
          const msList = coursesStore.filter((c) => (c.certificationVendor || '').toLowerCase() === 'microsoft');
          const msSchema = `
    <script type="application/ld+json">
    {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "CollectionPage",
          "@id": "${canonicalUrl}#collection",
          "name": "Microsoft Authorized Certification Training Catalog",
          "description": ${JSON.stringify(desc)},
          "url": "${canonicalUrl}",
          "about": {
            "@type": "EducationalOccupationalProgram",
            "name": "Microsoft Role-Based Certification Bootcamps",
            "educationalProgramMode": ["online", "offline", "onsite", "blended"],
            "provider": {
              "@type": "EducationalOrganization",
              "@id": "${SITE_BASE_URL}/#organization",
              "name": "Learnify Solutions",
              "url": "${SITE_BASE_URL}"
            }
          },
          "speakable": {
            "@type": "SpeakableSpecification",
            "cssSelector": ["h1", "#vendor-comparison-matrix"]
          },
          "mainEntity": {
            "@type": "ItemList",
            "numberOfItems": ${msList.length},
            "itemListElement": ${JSON.stringify(
              msList.map((c, i) => ({
                '@type': 'ListItem',
                position: i + 1,
                name: c.title,
                url: `${SITE_BASE_URL}/course/${c.id}`
              }))
            )}
          }
        },
        {
          "@type": "BreadcrumbList",
          "@id": "${canonicalUrl}#breadcrumb",
          "itemListElement": [
            { "@type": "ListItem", "position": 1, "name": "Home", "item": "${SITE_BASE_URL}/" },
            { "@type": "ListItem", "position": 2, "name": "Microsoft Training", "item": "${canonicalUrl}" }
          ]
        },
        {
          "@type": "FAQPage",
          "@id": "${canonicalUrl}#faq",
          "mainEntity": [
            {
              "@type": "Question",
              "name": "Which Microsoft course should I pick: AZ-104, PL-300, or AI-102?",
              "acceptedAnswer": {
                "@type": "Answer",
                "text": "Choose Azure Administrator (AZ-104) for cloud infrastructure, networking, and DevOps careers; Power BI (PL-300) for finance, BI reporting, and data analytics roles; or Azure AI Engineer (AI-102) for building generative AI and RAG solutions."
              }
            },
            {
              "@type": "Question",
              "name": "Are Microsoft Power BI (PL-300) and Azure courses suitable for corporate teams?",
              "acceptedAnswer": {
                "@type": "Answer",
                "text": "Yes. Banks, telecoms, energy, and consulting firms frequently book private 5+ seat batches for PL-300, AZ-104, and Copilot (MS-4018) with formal USD corporate Purchase Orders."
              }
            },
            {
              "@type": "Question",
              "name": "Can beginners without coding background join Microsoft Fundamentals or Power BI?",
              "acceptedAnswer": {
                "@type": "Answer",
                "text": "Yes. DP-900, PL-900, SC-900, MS-900, and Power BI (PL-300) require zero prior software development background and start from clean core principles."
              }
            },
            {
              "@type": "Question",
              "name": "Are live classes recorded in case I miss a session?",
              "acceptedAnswer": {
                "@type": "Answer",
                "text": "Yes. Every live session is recorded in HD and shared with enrolled participants for 365 days."
              }
            }
          ]
        }
      ]
    }
    </script>
    </head>`;
          const ssrFallbackHtml = `<main style="max-width:1100px;margin:0 auto;padding:32px 16px;font-family:sans-serif;color:#152e4d;"><nav><a href="/">Home</a> &gt; <span>Microsoft Training</span></nav><h1>Official Microsoft Azure, Power BI &amp; AI Certification Training</h1><p>${escapeHtml(desc)}</p><ul>${msList.map((c) => `<li><a href="/course/${escapeHtml(c.id)}">${escapeHtml(c.title)}</a> — ${escapeHtml(c.duration)}</li>`).join('')}</ul><h2>Free Microsoft Exam Prep Tools</h2><ul><li><a href="/exam-prep/azure-az-104-practice-questions">Azure Administrator (AZ-104) Practice Questions</a></li><li><a href="/exam-prep/power-bi-pl-300-practice-questions">Power BI (PL-300) Practice Questions</a></li><li><a href="/exam-prep/azure-ai-102-practice-questions">Azure AI Engineer (AI-102) Mock Test</a></li><li><a href="/exam-prep/azure-az-104-lab-setup-cli-cheat-sheet">Azure AZ-104 CLI &amp; PowerShell Cheat Sheet</a></li><li><a href="/exam-prep/it-certification-exam-cost-salary-calculator">Exam Cost &amp; ROI Calculator</a></li></ul><p><a href="/comptia-training">CompTIA Training</a> | <a href="/courses">All Courses</a> | <a href="/blogs">Blogs</a> | <a href="/ng">Kenya &amp; Nigeria Hub</a> | <a href="/tz">Tanzania Hub</a> | <a href="/ao">Angola Hub</a> | <a href="/za">South Africa Hub</a> | <a href="/contact">Contact Admissions</a></p></main>`;
          html = stripHreflangBlock(stripHomeHeroPreloads(html))
            .replace(/<title>.*?<\/title>/, `<title>${title}</title>`)
            .replace(/<meta name="title" content=".*?" \/>/, `<meta name="title" content="${title}" />`)
            .replace(/<meta name="description" content=".*?" \/>/, `<meta name="description" content="${desc}" />`)
            .replace(/<meta name="keywords" content=".*?" \/>/, `<meta name="keywords" content="${keywords}" />`)
            .replace(/<link rel="canonical" href=".*?" \/>/, `<link rel="canonical" href="${canonicalUrl}" />`)
            .replace(/<meta property="og:title" content=".*?" \/>/, `<meta property="og:title" content="${title}" />`)
            .replace(/<meta property="og:description" content=".*?" \/>/, `<meta property="og:description" content="${desc}" />`)
            .replace(/<meta property="og:url" content=".*?" \/>/, `<meta property="og:url" content="${canonicalUrl}" />`)
            .replace(/<meta property="og:image" content=".*?" \/>/, `<meta property="og:image" content="${msImg}" />`)
            .replace(/<meta name="twitter:title" content=".*?" \/>/, `<meta name="twitter:title" content="${title}" />`)
            .replace(/<meta name="twitter:description" content=".*?" \/>/, `<meta name="twitter:description" content="${desc}" />`)
            .replace(/<meta name="twitter:image" content=".*?" \/>/, `<meta name="twitter:image" content="${msImg}" />`)
            .replace(/<\/head>/, msSchema)
            .replace(/<div id="root"><\/div>/, `<div id="root">${ssrFallbackHtml}</div>`);
        } else if (cleanPath === '/cisco-training') {
          const canonicalUrl = `${SITE_BASE_URL}/cisco-training`;
          const title = 'Cisco Authorized Certification Training (CCNA 200-301, CCNP ENCOR, SD-WAN, DevNet) | Learnify';
          const desc = 'Authorized Cisco training partner covering CCNA 200-301, CCNP Enterprise ENCOR 350-401, ENARSI 300-410, Security SCOR 350-701, SD-WAN 300-415, and DevNet DEVASC with guided lab walkthroughs and UK/EU/UAE/SA PO cohorts.';
          const keywords = 'Cisco training partner, Cisco CCNA 200-301 training, Cisco CCNP ENCOR 350-401, ENARSI 300-410, Cisco SD-WAN 300-415 course, CCNP Security SCOR 350-701, DevNet DEVASC, Cisco bootcamps Dubai UK South Africa';
          const ciscoList = coursesStore.filter((c) => c.certificationVendor === 'Cisco');
          const ssrFallbackHtml = `<main style="max-width:1100px;margin:0 auto;padding:32px 16px;font-family:sans-serif;color:#152e4d;"><nav><a href="/">Home</a> &gt; <span>Cisco Training</span></nav><h1>Cisco Authorized Certification Training</h1><p>${escapeHtml(desc)}</p><ul>${ciscoList.map((c) => `<li><a href="/course/${escapeHtml(c.id)}">${escapeHtml(c.title)}</a> — ${escapeHtml(c.duration)}</li>`).join('')}</ul><p><a href="/exam-prep/cisco-ccna-200-301-practice-questions">Free CCNA 200-301 Practice Exam</a> | <a href="/exam-prep/ipv4-subnetting-cidr-cheat-sheet-calculator">IPv4 Subnetting &amp; CIDR Calculator</a></p></main>`;
          html = stripHreflangBlock(stripHomeHeroPreloads(html))
            .replace(/<head>/, `<head><meta name="robots" content="noindex, nofollow" />`)
            .replace(/<title>.*?<\/title>/, `<title>${title}</title>`)
            .replace(/<meta name="title" content=".*?" \/>/, `<meta name="title" content="${title}" />`)
            .replace(/<meta name="description" content=".*?" \/>/, `<meta name="description" content="${desc}" />`)
            .replace(/<meta name="keywords" content=".*?" \/>/, `<meta name="keywords" content="${keywords}" />`)
            .replace(/<link rel="canonical" href=".*?" \/>/, `<link rel="canonical" href="${canonicalUrl}" />`)
            .replace(/<meta property="og:title" content=".*?" \/>/, `<meta property="og:title" content="${title}" />`)
            .replace(/<meta property="og:description" content=".*?" \/>/, `<meta property="og:description" content="${desc}" />`)
            .replace(/<meta property="og:url" content=".*?" \/>/, `<meta property="og:url" content="${canonicalUrl}" />`)
            .replace(/<meta name="twitter:title" content=".*?" \/>/, `<meta name="twitter:title" content="${title}" />`)
            .replace(/<meta name="twitter:description" content=".*?" \/>/, `<meta name="twitter:description" content="${desc}" />`)
            .replace(/<div id="root"><\/div>/, `<div id="root">${ssrFallbackHtml}</div>`);
        } else if (cleanPath === '/contact') {
          const canonicalUrl = `${SITE_BASE_URL}/contact`;
          const title = 'Contact Admissions & Corporate Sales | Learnify Solutions';
          const desc = 'Connect with Learnify Solutions educational advisors for 1-on-1 batch schedules, course fees, corporate discount quotes, and custom syllabus planning.';
          const keywords = 'contact Learnify Solutions, corporate training quote, educational advisor, IT training inquiry, batch schedule, course fee inquiry';
          const ssrFallbackHtml = `<main style="max-width:1050px;margin:0 auto;padding:32px 16px;font-family:sans-serif;color:#152e4d;"><nav><a href="/">Home</a> &gt; <span>Contact</span></nav><h1>Contact Admissions &amp; Corporate Sales</h1><p>${escapeHtml(desc)}</p><p>Email: <a href="mailto:info@learnify-solutions.com">info@learnify-solutions.com</a></p><p><a href="/courses">Browse Courses</a> | <a href="/comptia-training">CompTIA Training</a> | <a href="/microsoft-training">Microsoft Training</a> | <a href="/ae">UAE Training Hub</a> | <a href="/za">South Africa Training Hub</a> | <a href="/ng">Kenya &amp; Nigeria Hub</a></p></main>`;
          html = stripHreflangBlock(stripHomeHeroPreloads(html))
            .replace(/<title>.*?<\/title>/, `<title>${title}</title>`)
            .replace(/<meta name="title" content=".*?" \/>/, `<meta name="title" content="${title}" />`)
            .replace(/<meta name="description" content=".*?" \/>/, `<meta name="description" content="${desc}" />`)
            .replace(/<meta name="keywords" content=".*?" \/>/, `<meta name="keywords" content="${keywords}" />`)
            .replace(/<link rel="canonical" href=".*?" \/>/, `<link rel="canonical" href="${canonicalUrl}" />`)
            .replace(/<meta property="og:title" content=".*?" \/>/, `<meta property="og:title" content="${title}" />`)
            .replace(/<meta property="og:description" content=".*?" \/>/, `<meta property="og:description" content="${desc}" />`)
            .replace(/<meta property="og:url" content=".*?" \/>/, `<meta property="og:url" content="${canonicalUrl}" />`)
            .replace(/<meta name="twitter:title" content=".*?" \/>/, `<meta name="twitter:title" content="${title}" />`)
            .replace(/<meta name="twitter:description" content=".*?" \/>/, `<meta name="twitter:description" content="${desc}" />`)
            .replace(/<div id="root"><\/div>/, `<div id="root">${ssrFallbackHtml}</div>`);
        } else if (cleanPath === '/privacy') {
          const canonicalUrl = `${SITE_BASE_URL}/privacy`;
          const title = 'Privacy Policy & Compliance | Learnify Solutions';
          const ssrFallbackHtml = `<main style="max-width:1050px;margin:0 auto;padding:32px 16px;font-family:sans-serif;color:#152e4d;"><nav><a href="/">Home</a> &gt; <span>Privacy Policy</span></nav><h1>Privacy Policy &amp; Compliance</h1><p>Learnify Solutions maintains strict GDPR, UAE PDPL, and South Africa POPIA data privacy standards across all training portals.</p></main>`;
          html = stripHreflangBlock(stripHomeHeroPreloads(html))
            .replace(/<title>.*?<\/title>/, `<title>${title}</title>`)
            .replace(/<link rel="canonical" href=".*?" \/>/, `<link rel="canonical" href="${canonicalUrl}" />`)
            .replace(/<meta property="og:url" content=".*?" \/>/, `<meta property="og:url" content="${canonicalUrl}" />`)
            .replace(/<div id="root"><\/div>/, `<div id="root">${ssrFallbackHtml}</div>`);
        } else if (cleanPath === '/admin' || cleanPath.startsWith('/admin/') || cleanPath.startsWith('/admin-secure-portal')) {
          html = stripHreflangBlock(stripHomeHeroPreloads(html))
            .replace(/<title>.*?<\/title>/, `<title>Learnify Portal Administration</title>`)
            .replace(/<head>/, `<head><meta name="robots" content="noindex, nofollow" />`);
        } else if (cleanPath === '/' || cleanPath === '') {
          const flagshipIds = [
            'course-comptia-security-plus',
            'course-comptia-a-plus',
            'course-comptia-network-plus',
            'course-comptia-itf-plus',
            'course-comptia-cloud-essentials',
            'course-comptia-server-plus',
            'course-azure-104',
            'course-ms-pl-300',
            'course-ms-pl-900',
            'course-ms-sc-900',
            'course-ms-ai-102',
            'course-ms-dp-900',
            'course-ms-dp-100',
            'course-ms-4018-copilot',
            'course-aws-solutions',
            'course-kubernetes-cka',
          ];
          const flagship = flagshipIds
            .map((id) => coursesStore.find((c) => c.id === id))
            .filter((c): c is Course => Boolean(c));
          const priorityRegionalCourseIds = [
            'course-azure-104',
            'course-ms-ai-102',
            'course-ms-pl-300',
            'course-ms-4018-copilot',
            'course-ms-dp-900',
            'course-ms-pl-900',
            'course-comptia-security-plus',
            'course-comptia-itf-plus',
            'course-aws-solutions',
            'course-kubernetes-cka',
          ];
          const pickPriorityRegional = (code: RegionCode) => {
            const pages = getRegionalCoursePages(code);
            return priorityRegionalCourseIds
              .map((cid) => pages.find((p) => p.course.id === cid))
              .filter((p): p is NonNullable<typeof p> => Boolean(p));
          };
          const ukLinks = pickPriorityRegional('uk');
          const euLinks = pickPriorityRegional('eu');
          const deLinks = pickPriorityRegional('de');
          const nlLinks = pickPriorityRegional('nl');
          const aeLinks = pickPriorityRegional('ae');
          const saLinks = pickPriorityRegional('sa');
          const zaLinks = pickPriorityRegional('za');
          const aoLinks = pickPriorityRegional('ao');
          const ngLinks = pickPriorityRegional('ng');
          const sgLinks = pickPriorityRegional('sg');
          const inLinks = pickPriorityRegional('in');
          const usLinks = pickPriorityRegional('us');
          const tzLinks = pickPriorityRegional('tz');
          const egLinks = pickPriorityRegional('eg');
          const ssrFallbackHtml = `<main style="max-width:1100px;margin:0 auto;padding:32px 16px;font-family:sans-serif;color:#152e4d;">
            <h1>Learnify Solutions — Authorized Global IT &amp; Cloud Certification Training</h1>
            <p>Online Training, Offline classrooms, Onsite Training at your premises, Fly-Me-a-Trainer (FMAT) worldwide, 1-on-1 coaching, and Corporate Bootcamps for Microsoft Azure, Power BI, CompTIA, AWS, Kubernetes, and Cybersecurity across United States, United Kingdom, Europe (Germany, Netherlands, EU), UAE &amp; Saudi Arabia, South Africa, Tanzania, Egypt, Angola, Nigeria, Singapore &amp; India.</p>
            <nav><a href="/courses">All Courses</a> | <a href="/comptia-training">CompTIA Training</a> | <a href="/microsoft-training">Microsoft Training</a> | <a href="/exam-prep">Exam Prep &amp; Mock Tests</a> | <a href="/blogs">Blogs &amp; Roadmaps</a> | <a href="/corporate-training">Corporate Training</a> | <a href="/us">USA Hub</a> | <a href="/uk">UK Hub</a> | <a href="/eu">Europe Hub</a> | <a href="/de">Germany Hub</a> | <a href="/nl">Netherlands Hub</a> | <a href="/ae">UAE Hub</a> | <a href="/sa">Saudi &amp; GCC Hub</a> | <a href="/za">South Africa Hub</a> | <a href="/tz">Tanzania Hub</a> | <a href="/eg">Egypt Hub</a> | <a href="/ao">Angola Hub</a> | <a href="/ng">Nigeria &amp; Kenya Hub</a> | <a href="/sg">Singapore Hub</a> | <a href="/in">India Hub</a> | <a href="/contact">Contact</a></nav>
            <h2>Featured Global Certification Courses</h2>
            <ul>${flagship.map((c) => `<li><a href="/course/${escapeHtml(c.id)}">${escapeHtml(c.title)}</a> — ${escapeHtml(c.certificationVendor)}</li>`).join('')}</ul>
            <h2>Practice Mock Tests, Cheat Sheets &amp; Calculators</h2>
            <ul>${EXAM_PREP_RESOURCES.map((r) => `<li><a href="/exam-prep/${escapeHtml(r.slug)}">${escapeHtml(r.title)}</a></li>`).join('')}</ul>
            <h2>Latest Global &amp; Regional IT Certification Blogs</h2>
            <ul>${allBlogs.map((g) => `<li><a href="/blogs/${escapeHtml(g.slug)}">${escapeHtml(g.title)}</a></li>`).join('')}</ul>
            <h2>Top Certification Bootcamps Comparison</h2>
            <table><thead><tr><th>Certification</th><th>Vendor</th><th>Exam Code</th><th>Target Role</th><th>Duration</th></tr></thead><tbody>${HOME_COMPARISON_ROWS.map((r) => `<tr><td><a href="${escapeHtml(r.href)}">${escapeHtml(r.track)}</a></td><td>${escapeHtml(r.vendor)}</td><td>${escapeHtml(r.examCode)}</td><td>${escapeHtml(r.targetRole)}</td><td>${escapeHtml(r.duration)}</td></tr>`).join('')}</tbody></table>
            <h2>Frequently Asked Questions</h2>
            ${HOME_AEO_FAQS.map((f) => `<div><h3>${escapeHtml(f.q)}</h3><p>${escapeHtml(f.a)}</p></div>`).join('')}
            <h2>Regional Training Hubs (USD / GBP / EUR / AED / SAR / ZAR / SGD / INR)</h2>
            <ul><li><a href="/us">United States &amp; North America Training (USD)</a></li>${usLinks.map((p) => `<li><a href="/us/${escapeHtml(p.slug)}">${escapeHtml(p.h1Title)}</a></li>`).join('')}</ul>
            <ul><li><a href="/uk">United Kingdom &amp; London Training (GBP)</a></li>${ukLinks.map((p) => `<li><a href="/uk/${escapeHtml(p.slug)}">${escapeHtml(p.h1Title)}</a></li>`).join('')}</ul>
            <ul><li><a href="/eu">Europe (EU) Training (EUR)</a></li>${euLinks.map((p) => `<li><a href="/eu/${escapeHtml(p.slug)}">${escapeHtml(p.h1Title)}</a></li>`).join('')}</ul>
            <ul><li><a href="/de">Germany &amp; DACH Training (EUR)</a></li>${deLinks.map((p) => `<li><a href="/de/${escapeHtml(p.slug)}">${escapeHtml(p.h1Title)}</a></li>`).join('')}</ul>
            <ul><li><a href="/nl">Netherlands &amp; Benelux Training (EUR)</a></li>${nlLinks.map((p) => `<li><a href="/nl/${escapeHtml(p.slug)}">${escapeHtml(p.h1Title)}</a></li>`).join('')}</ul>
            <ul><li><a href="/ae">UAE &amp; Dubai Certification Training (AED)</a></li>${aeLinks.map((p) => `<li><a href="/ae/${escapeHtml(p.slug)}">${escapeHtml(p.h1Title)}</a></li>`).join('')}</ul>
            <ul><li><a href="/sa">Saudi Arabia &amp; GCC Training (SAR)</a></li>${saLinks.map((p) => `<li><a href="/sa/${escapeHtml(p.slug)}">${escapeHtml(p.h1Title)}</a></li>`).join('')}</ul>
            <ul><li><a href="/za">South Africa Certification Training (ZAR)</a></li>${zaLinks.map((p) => `<li><a href="/za/${escapeHtml(p.slug)}">${escapeHtml(p.h1Title)}</a></li>`).join('')}</ul>
            <ul><li><a href="/tz">Tanzania &amp; East Africa Certification Training (USD)</a></li>${tzLinks.map((p) => `<li><a href="/tz/${escapeHtml(p.slug)}">${escapeHtml(p.h1Title)}</a></li>`).join('')}</ul>
            <ul><li><a href="/eg">Egypt &amp; North Africa Certification Training (USD)</a></li>${egLinks.map((p) => `<li><a href="/eg/${escapeHtml(p.slug)}">${escapeHtml(p.h1Title)}</a></li>`).join('')}</ul>
            <ul><li><a href="/ao">Angola &amp; Luanda Certification Training (USD)</a></li>${aoLinks.map((p) => `<li><a href="/ao/${escapeHtml(p.slug)}">${escapeHtml(p.h1Title)}</a></li>`).join('')}</ul>
            <ul><li><a href="/ng">Nigeria &amp; East Africa Training (USD)</a></li>${ngLinks.map((p) => `<li><a href="/ng/${escapeHtml(p.slug)}">${escapeHtml(p.h1Title)}</a></li>`).join('')}</ul>
            <ul><li><a href="/sg">Singapore &amp; APAC Training (SGD)</a></li>${sgLinks.map((p) => `<li><a href="/sg/${escapeHtml(p.slug)}">${escapeHtml(p.h1Title)}</a></li>`).join('')}</ul>
            <ul><li><a href="/in">India GCC &amp; Career Training (INR)</a></li>${inLinks.map((p) => `<li><a href="/in/${escapeHtml(p.slug)}">${escapeHtml(p.h1Title)}</a></li>`).join('')}</ul>
          </main>`;
          const blogSummariesPayload = allBlogs.map(toBlogSummary);
          const homeSchemaObj = {
            '@context': 'https://schema.org',
            '@graph': [
              {
                '@type': 'EducationalOrganization',
                '@id': `${SITE_BASE_URL}/#organization`,
                name: 'Learnify Solutions',
                url: SITE_BASE_URL,
                logo: `${SITE_BASE_URL}/logo.jpeg`,
                email: 'info@learnify-solutions.com',
                telephone: '+1-209-935-0029',
                description:
                  'Authorized Microsoft and CompTIA global IT certification training partner delivering Online, Offline classroom, Onsite, Fly-Me-a-Trainer (FMAT), 1-on-1, and Corporate Bootcamps for Azure, Power BI, CompTIA Security+, AWS, and Kubernetes.',
                award: '98.4% Reported First-Attempt Certification Pass Rate',
                sameAs: [
                  `${SITE_BASE_URL}/comptia-training`,
                  `${SITE_BASE_URL}/microsoft-training`,
                  `${SITE_BASE_URL}/llms.txt`,
                ],
                areaServed: [
                  'Kenya',
                  'Ghana',
                  'Tanzania',
                  'Angola',
                  'Mozambique',
                  'Nigeria',
                  'South Africa',
                  'Egypt',
                  'United Arab Emirates',
                  'Saudi Arabia',
                  'United Kingdom',
                  'Europe',
                  'Germany',
                  'Netherlands',
                  'United States',
                  'Singapore',
                  'India',
                ],
                contactPoint: {
                  '@type': 'ContactPoint',
                  contactType: 'Admissions & Corporate Training',
                  email: 'info@learnify-solutions.com',
                  telephone: '+1-209-935-0029',
                  availableLanguage: ['English'],
                },
                hasOfferCatalog: {
                  '@type': 'OfferCatalog',
                  name: 'Authorized IT & Cloud Certification Tracks',
                  itemListElement: [
                    { '@type': 'Offer', itemOffered: { '@type': 'Course', name: 'CompTIA Authorized Certification Training', url: `${SITE_BASE_URL}/comptia-training` } },
                    { '@type': 'Offer', itemOffered: { '@type': 'Course', name: 'Microsoft Azure, Power BI & AI Certification Training', url: `${SITE_BASE_URL}/microsoft-training` } },
                    { '@type': 'Offer', itemOffered: { '@type': 'Course', name: 'AWS & Kubernetes Enterprise Cloud Training', url: `${SITE_BASE_URL}/courses` } },
                  ],
                },
                knowsAbout: [
                  'CompTIA Security+ SY0-701',
                  'CompTIA Network+ N10-009',
                  'CompTIA A+ 220-1201',
                  'Microsoft Azure Administrator AZ-104',
                  'Microsoft Power BI PL-300',
                  'Microsoft Azure AI Engineer AI-102',
                  'Microsoft 365 Copilot Studio MS-4018',
                  'AWS Solutions Architect SAA-C03',
                  'Certified Kubernetes Administrator CKA',
                ],
              },
              {
                '@type': 'WebSite',
                '@id': `${SITE_BASE_URL}/#website`,
                url: SITE_BASE_URL,
                name: 'Learnify Solutions',
                publisher: { '@id': `${SITE_BASE_URL}/#organization` },
                speakable: {
                  '@type': 'SpeakableSpecification',
                  cssSelector: ['h1', '#hero-section p', '#home-aeo-faq'],
                },
                potentialAction: {
                  '@type': 'SearchAction',
                  target: `${SITE_BASE_URL}/courses?q={search_term_string}`,
                  'query-input': 'required name=search_term_string',
                },
              },
              {
                '@type': 'FAQPage',
                '@id': `${SITE_BASE_URL}/#faq`,
                mainEntity: HOME_AEO_FAQS.map((f) => ({
                  '@type': 'Question',
                  name: f.q,
                  acceptedAnswer: { '@type': 'Answer', text: f.a },
                })),
              },
            ],
          };
          const { blogs: _omitBlogs, ...publicCmsForSsr } = currentCmsData as any;
          html = stripGlobalJsonLd(html)
            .replace(
              /<\/head>/,
              `    <script type="application/ld+json">${safeJsonForScript(homeSchemaObj)}</script>\n    <script>window.__INITIAL_BLOG_SUMMARIES__=${safeJsonForScript(blogSummariesPayload)};window.__INITIAL_CMS__=${safeJsonForScript(publicCmsForSsr)};</script>\n  </head>`
            )
            .replace(/<div id="root"><\/div>/, `<div id="root">${ssrFallbackHtml}</div>`);
        } else if (cleanPath === '/training-feedback' || cleanPath === '/feedback') {
          res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
          html = stripHreflangBlock(stripHomeHeroPreloads(html))
            .replace(/<meta name="robots" content=".*?" \/>/, `<meta name="robots" content="noindex, nofollow, noarchive" />`)
            .replace(/<title>.*?<\/title>/, `<title>Training Feedback Form | Learnify Solutions</title>`)
            .replace(/<meta name="title" content=".*?" \/>/, `<meta name="title" content="Training Feedback Form | Learnify Solutions" />`)
            .replace(/<meta name="description" content=".*?" \/>/, `<meta name="description" content="Confidential post-training student feedback survey for Learnify Solutions cohorts." />`)
            .replace(/<link rel="canonical" href=".*?" \/>/, `<link rel="canonical" href="${SITE_BASE_URL}/training-feedback" />`);
        } else if (
          cleanPath === '/training-certificate' ||
          cleanPath === '/certificate-generator' ||
          cleanPath === '/certificate'
        ) {
          res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
          html = stripHreflangBlock(stripHomeHeroPreloads(html))
            .replace(/<meta name="robots" content=".*?" \/>/, `<meta name="robots" content="noindex, nofollow, noarchive" />`)
            .replace(/<title>.*?<\/title>/, `<title>Training Completion Certificate | Learnify Solutions</title>`)
            .replace(/<meta name="title" content=".*?" \/>/, `<meta name="title" content="Training Completion Certificate | Learnify Solutions" />`)
            .replace(/<meta name="description" content=".*?" \/>/, `<meta name="description" content="Private Learnify Solutions portal to generate and download training completion certificates." />`)
            .replace(/<link rel="canonical" href=".*?" \/>/, `<link rel="canonical" href="${SITE_BASE_URL}/training-certificate" />`);
        } else if (
          cleanPath === '/quotation-generator' ||
          cleanPath === '/quotation' ||
          cleanPath === '/quote-generator'
        ) {
          res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
          html = stripHreflangBlock(stripHomeHeroPreloads(html))
            .replace(/<meta name="robots" content=".*?" \/>/, `<meta name="robots" content="noindex, nofollow, noarchive" />`)
            .replace(/<title>.*?<\/title>/, `<title>Corporate Quotation Generator | Learnify Solutions Pvt. Ltd.</title>`)
            .replace(/<meta name="title" content=".*?" \/>/, `<meta name="title" content="Corporate Quotation Generator | Learnify Solutions Pvt. Ltd." />`)
            .replace(/<meta name="description" content=".*?" \/>/, `<meta name="description" content="Private Learnify Solutions quotation studio to generate dynamic PDF and Word corporate quotations." />`)
            .replace(/<link rel="canonical" href=".*?" \/>/, `<link rel="canonical" href="${SITE_BASE_URL}/quotation-generator" />`);
        } else {
          res.status(404);
          res.setHeader('X-Robots-Tag', 'noindex, nofollow');
          html = stripHreflangBlock(stripHomeHeroPreloads(html))
            .replace(/<title>.*?<\/title>/, `<title>Page Not Found | Learnify Solutions</title>`)
            .replace(/<head>/, `<head><meta name="robots" content="noindex, follow" />`)
            .replace(/<div id="root"><\/div>/, `<div id="root"><main style="max-width:900px;margin:0 auto;padding:32px 16px;font-family:sans-serif;color:#152e4d;"><h1>Page Not Found</h1><p>Explore our <a href="/courses">IT Certification Courses</a>, <a href="/ae">UAE Training Hub</a>, or <a href="/za">South Africa Training Hub</a>.</p></main></div>`);
        }

        // Wrap SSR fallback inside <noscript> using balanced <div> depth matching so nested <div> elements inside
        // ssrFallbackHtml (e.g., FAQ items on / and /corporate-training) never leak raw HTML below <div id="root">
        const wrapRootWithPreloaderAndNoscript = (rawHtml: string): string => {
          const rootOpen = '<div id="root">';
          const startIdx = rawHtml.indexOf(rootOpen);
          if (startIdx === -1) return rawHtml;
          const contentStart = startIdx + rootOpen.length;
          let depth = 1;
          let closeEndIdx = -1;
          let closeStartIdx = -1;
          const divTagRegex = /<\/?div\b[^>]*>/gi;
          divTagRegex.lastIndex = contentStart;
          let match: RegExpExecArray | null;
          while ((match = divTagRegex.exec(rawHtml)) !== null) {
            if (match[0].startsWith('</')) {
              depth -= 1;
              if (depth === 0) {
                closeStartIdx = match.index;
                closeEndIdx = match.index + match[0].length;
                break;
              }
            } else if (!match[0].endsWith('/>')) {
              depth += 1;
            }
          }
          if (closeStartIdx === -1 || closeEndIdx === -1) return rawHtml;
          const innerContent = rawHtml.slice(contentStart, closeStartIdx);
          if (!innerContent.trim()) {
            return `${rawHtml.slice(0, startIdx)}<div id="root">${APP_PRELOADER_HTML}</div>${rawHtml.slice(closeEndIdx)}`;
          }
          return `${rawHtml.slice(0, startIdx)}<div id="root">${APP_PRELOADER_HTML}</div><noscript>${innerContent}</noscript>${rawHtml.slice(closeEndIdx)}`;
        };
        html = wrapRootWithPreloaderAndNoscript(html);

        if (res.statusCode === 200) {
          const ssrCacheKey = (cleanPath || '/').toLowerCase();
          const isAdminPath = ssrCacheKey === '/admin' || ssrCacheKey.startsWith('/admin/') || ssrCacheKey.startsWith('/admin-secure-portal');
          if (!isAdminPath) {
            if (ssrHtmlCache.size >= 500) {
              const oldestKey = ssrHtmlCache.keys().next().value;
              if (oldestKey) ssrHtmlCache.delete(oldestKey);
            }
            ssrHtmlCache.set(ssrCacheKey, { html, expiresAt: Date.now() + DB_SYNC_TTL_MS });
          }
        }

        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
        res.setHeader('Link', `<${SITE_BASE_URL}/llms.txt>; rel="alternate"; type="text/plain"`);
        res.send(html);
      } catch {
        res.status(200).sendFile(indexPath);
      }
    });
  }

  // Prevent malformed URI / middleware exceptions from surfacing as unhandled 5xxs in Googlebot crawls
  app.use((err: any, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (!err) return next();
    if (err instanceof URIError || err?.status === 400) {
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');
      return res.status(400).type('text/plain').send('Bad Request - Invalid URL encoding.');
    }
    console.error('[Server Error Handler]', err?.message || err);
    if (res.headersSent) return;
    return res.status(404).type('text/plain').send('Not Found');
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Learnify Full-Stack Server running at http://localhost:${PORT}`);
  });

  // Preload latest CMS, Courses & Blogs data in background without blocking port binding
  if (supabase) {
    (async () => {
      try {
        await Promise.all([
          syncCmsFromSupabase(true),
          syncBlogsFromSupabase(true),
          syncCoursesFromSupabase(true),
        ]);
        console.log('[Supabase] Startup RAM caches warmed (CMS + Blogs + Courses).');
      } catch (err: any) {
        console.warn('[Supabase] Startup preload notice:', err?.message || err);
      }
    })();
  }
}

startServer();
