import React, { useMemo, useState } from 'react';
import {
  Star,
  CheckCircle2,
  Send,
  Loader2,
  ShieldCheck,
  Award,
  UserCheck,
  MessageSquareText,
  Sparkles,
  RotateCcw,
} from 'lucide-react';
import { LearnifyLogo } from './LearnifyLogo';
import { submitTrainingFeedback } from '../services/cmsService';
import type { TrainingFeedbackSubmission } from '../types';

const RATING_LABELS: Record<number, string> = {
  1: 'Needs Improvement',
  2: 'Fair',
  3: 'Good',
  4: 'Very Good',
  5: 'Excellent!',
};

interface StarRatingRowProps {
  id: string;
  label: string;
  helper?: string;
  value: number;
  onChange: (val: number) => void;
}

const StarRatingRow: React.FC<StarRatingRowProps> = ({ id, label, helper, value, onChange }) => {
  const [hoverVal, setHoverVal] = useState(0);
  const active = hoverVal || value;

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-3.5 border-b border-slate-100 last:border-b-0">
      <div>
        <label htmlFor={id} className="text-sm font-semibold text-[#152e4d] block">
          {label} <span className="text-[#ea6d24]">*</span>
        </label>
        {helper && <p className="text-xs text-slate-500 mt-0.5">{helper}</p>}
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            aria-label={`${label}: ${star} out of 5`}
            onMouseEnter={() => setHoverVal(star)}
            onMouseLeave={() => setHoverVal(0)}
            onClick={() => onChange(star)}
            className="p-1 rounded-lg transition-transform hover:scale-110 focus:outline-hidden focus:ring-2 focus:ring-[#ea6d24]/40 cursor-pointer"
          >
            <Star
              className={`w-6 h-6 transition-colors ${
                star <= active
                  ? 'text-[#ea6d24] fill-[#ea6d24]'
                  : 'text-slate-300 fill-slate-100'
              }`}
            />
          </button>
        ))}
        <span className="text-xs font-semibold text-slate-500 w-24 text-right hidden sm:inline">
          {active ? RATING_LABELS[active] : 'Select'}
        </span>
      </div>
    </div>
  );
};

function readInitialParam(key: string): string {
  if (typeof window === 'undefined') return '';
  const params = new URLSearchParams(window.location.search);
  return (params.get(key) || '').trim();
}

export const TrainingFeedbackView: React.FC = () => {
  const prefillCourse = useMemo(() => readInitialParam('course'), []);
  const prefillTrainer = useMemo(() => readInitialParam('trainer'), []);
  const prefillBatch = useMemo(() => readInitialParam('batch'), []);

  const [studentName, setStudentName] = useState('');
  const [studentEmail, setStudentEmail] = useState('');
  const [company, setCompany] = useState('');
  const [courseName, setCourseName] = useState(prefillCourse);
  const [trainerName, setTrainerName] = useState(prefillTrainer);
  const [batchDate, setBatchDate] = useState(prefillBatch);

  const [overallRating, setOverallRating] = useState(0);
  const [instructorKnowledge, setInstructorKnowledge] = useState(0);
  const [instructorClarity, setInstructorClarity] = useState(0);
  const [handsOnLabs, setHandsOnLabs] = useState(0);
  const [courseMaterial, setCourseMaterial] = useState(0);
  const [paceAndTiming, setPaceAndTiming] = useState<'Too Slow' | 'Just Right' | 'Too Fast' | ''>('');
  const [npsScore, setNpsScore] = useState<number | null>(null);
  const [confidenceGain, setConfidenceGain] = useState<
    'Very Confident' | 'Somewhat Confident' | 'Need More Practice' | ''
  >('');
  const [whatWentWell, setWhatWentWell] = useState('');
  const [improvementSuggestions, setImprovementSuggestions] = useState('');
  const [testimonialConsent, setTestimonialConsent] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const completedSteps = useMemo(() => {
    let count = 0;
    if (studentName.trim() && studentEmail.trim() && courseName.trim()) count += 1;
    if (overallRating > 0 && npsScore !== null) count += 1;
    if (
      instructorKnowledge > 0 &&
      instructorClarity > 0 &&
      handsOnLabs > 0 &&
      courseMaterial > 0 &&
      paceAndTiming
    ) {
      count += 1;
    }
    if (whatWentWell.trim() || improvementSuggestions.trim()) count += 1;
    return count;
  }, [
    studentName,
    studentEmail,
    courseName,
    overallRating,
    npsScore,
    instructorKnowledge,
    instructorClarity,
    handsOnLabs,
    courseMaterial,
    paceAndTiming,
    whatWentWell,
    improvementSuggestions,
  ]);

  const progressPct = Math.round((completedSteps / 4) * 100);

  const resetForm = () => {
    setStudentName('');
    setStudentEmail('');
    setCompany('');
    setCourseName(prefillCourse);
    setTrainerName(prefillTrainer);
    setBatchDate(prefillBatch);
    setOverallRating(0);
    setInstructorKnowledge(0);
    setInstructorClarity(0);
    setHandsOnLabs(0);
    setCourseMaterial(0);
    setPaceAndTiming('');
    setNpsScore(null);
    setConfidenceGain('');
    setWhatWentWell('');
    setImprovementSuggestions('');
    setTestimonialConsent(false);
    setError('');
    setSubmitted(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!studentName.trim() || !studentEmail.trim()) {
      setError('Please enter your full name and email address.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(studentEmail.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!courseName.trim()) {
      setError('Please enter the course or training program name.');
      return;
    }
    if (!overallRating) {
      setError('Please rate your overall training experience (1–5 stars).');
      return;
    }
    if (npsScore === null) {
      setError('Please select how likely you are to recommend Learnify Solutions (0–10).');
      return;
    }
    if (!instructorKnowledge || !instructorClarity || !handsOnLabs || !courseMaterial) {
      setError('Please rate all four training quality criteria (instructor, clarity, labs & material).');
      return;
    }
    if (!paceAndTiming) {
      setError('Please select how you felt about the training pace & timing.');
      return;
    }

    setSubmitting(true);
    try {
      const payload: Omit<TrainingFeedbackSubmission, 'id' | 'createdAt'> = {
        studentName: studentName.trim(),
        studentEmail: studentEmail.trim(),
        company: company.trim() || undefined,
        courseName: courseName.trim(),
        trainerName: trainerName.trim() || undefined,
        batchDate: batchDate.trim() || undefined,
        overallRating,
        instructorKnowledge,
        instructorClarity,
        handsOnLabs,
        courseMaterial,
        paceAndTiming,
        npsScore,
        confidenceGain: confidenceGain || 'Very Confident',
        whatWentWell: whatWentWell.trim() || undefined,
        improvementSuggestions: improvementSuggestions.trim() || undefined,
        testimonialConsent,
      };
      await submitTrainingFeedback(payload);
      setSubmitted(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not submit your feedback right now. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] flex flex-col font-sans text-slate-900">
      {/* Clean Standalone Branded Header (no public site navigation) */}
      <header className="w-full bg-white border-b border-slate-200 sticky top-0 z-30 shadow-xs">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 sm:h-20 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <LearnifyLogo className="h-9 sm:h-11 w-auto" />
          </div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#152e4d]/5 border border-[#152e4d]/15 text-[#152e4d] text-xs font-bold">
            <ShieldCheck className="w-3.5 h-3.5 text-[#ea6d24]" />
            <span>Private Student Survey</span>
          </div>
        </div>
        {!submitted && (
          <div className="w-full h-1 bg-slate-100">
            <div
              className="h-full bg-gradient-to-r from-[#152e4d] to-[#ea6d24] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        )}
      </header>

      <main className="flex-1 w-full max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        {submitted ? (
          <section className="bg-white rounded-3xl border border-slate-200 shadow-lg overflow-hidden">
            <div className="bg-gradient-to-r from-[#152e4d] to-[#1b406c] px-6 sm:px-10 py-10 text-center text-white space-y-3">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center">
                <CheckCircle2 className="w-9 h-9 text-emerald-300" />
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                Thank You, {studentName.split(' ')[0]}!
              </h1>
              <p className="text-sm sm:text-base text-slate-200 max-w-md mx-auto">
                Your training feedback for <strong className="text-white">{courseName}</strong> has been securely recorded. We truly appreciate your time!
              </p>
            </div>
            <div className="p-6 sm:p-10 space-y-6 text-center">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-lg mx-auto">
                <div className="bg-[#f8fafc] border border-slate-200 rounded-xl p-3">
                  <p className="text-[11px] uppercase font-bold tracking-wider text-slate-500">Overall Rating</p>
                  <p className="text-lg font-extrabold text-[#152e4d] mt-0.5">{overallRating} / 5</p>
                </div>
                <div className="bg-[#f8fafc] border border-slate-200 rounded-xl p-3">
                  <p className="text-[11px] uppercase font-bold tracking-wider text-slate-500">Recommendation</p>
                  <p className="text-lg font-extrabold text-[#ea6d24] mt-0.5">{npsScore} / 10</p>
                </div>
                <div className="bg-[#f8fafc] border border-slate-200 rounded-xl p-3">
                  <p className="text-[11px] uppercase font-bold tracking-wider text-slate-500">Training Pace</p>
                  <p className="text-sm font-extrabold text-[#152e4d] mt-1">{paceAndTiming}</p>
                </div>
              </div>
              <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                Our academic quality team reviews every submission to continuously improve live labs, curriculum depth, and instructor support.
              </p>
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 text-sm font-semibold transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Submit Another Response</span>
              </button>
            </div>
          </section>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6" noValidate>
            {/* Hero Intro Card */}
            <section className="relative overflow-hidden bg-gradient-to-br from-[#152e4d] via-[#1b3d66] to-[#12263f] text-white rounded-3xl p-6 sm:p-9 shadow-md">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-12 -top-12 w-48 h-48 rounded-full bg-[#ea6d24]/20 blur-2xl"
              />
              <div className="relative space-y-2.5">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#ea6d24]/20 border border-[#ea6d24]/40 text-orange-200 text-xs font-bold uppercase tracking-wider">
                  <Sparkles className="w-3.5 h-3.5" />
                  Training Completion Feedback
                </span>
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight">
                  Share Your Learning Experience
                </h1>
                <p className="text-sm sm:text-base text-slate-200 max-w-xl leading-relaxed">
                  It takes less than 2 minutes. Your honest feedback helps Learnify Solutions deliver even better live labs, exam prep, and instructor mentorship.
                </p>
              </div>
            </section>

            {/* Section 1: Attendee & Course Details */}
            <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-5">
              <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
                <div className="w-9 h-9 rounded-xl bg-[#152e4d]/8 flex items-center justify-center text-[#152e4d]">
                  <UserCheck className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-[#152e4d]">1. Training &amp; Attendee Details</h2>
                  <p className="text-xs text-slate-500">Basic information to map your feedback to the right cohort</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="fb-name" className="block text-xs font-bold text-[#152e4d] uppercase tracking-wider mb-1.5">
                    Full Name <span className="text-[#ea6d24]">*</span>
                  </label>
                  <input
                    id="fb-name"
                    type="text"
                    required
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    placeholder="e.g. Aarav Sharma"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-slate-50/50 focus:bg-white focus:border-[#ea6d24] focus:ring-2 focus:ring-[#ea6d24]/20 outline-hidden text-sm transition-all"
                  />
                </div>
                <div>
                  <label htmlFor="fb-email" className="block text-xs font-bold text-[#152e4d] uppercase tracking-wider mb-1.5">
                    Email Address <span className="text-[#ea6d24]">*</span>
                  </label>
                  <input
                    id="fb-email"
                    type="email"
                    required
                    value={studentEmail}
                    onChange={(e) => setStudentEmail(e.target.value)}
                    placeholder="you@company.com"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-slate-50/50 focus:bg-white focus:border-[#ea6d24] focus:ring-2 focus:ring-[#ea6d24]/20 outline-hidden text-sm transition-all"
                  />
                </div>
                <div>
                  <label htmlFor="fb-course" className="block text-xs font-bold text-[#152e4d] uppercase tracking-wider mb-1.5">
                    Course / Training Name <span className="text-[#ea6d24]">*</span>
                  </label>
                  <input
                    id="fb-course"
                    type="text"
                    required
                    value={courseName}
                    onChange={(e) => setCourseName(e.target.value)}
                    placeholder="e.g. Microsoft Azure AZ-104 / CompTIA Security+"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-slate-50/50 focus:bg-white focus:border-[#ea6d24] focus:ring-2 focus:ring-[#ea6d24]/20 outline-hidden text-sm transition-all"
                  />
                </div>
                <div>
                  <label htmlFor="fb-company" className="block text-xs font-bold text-[#152e4d] uppercase tracking-wider mb-1.5">
                    Company / Organization
                  </label>
                  <input
                    id="fb-company"
                    type="text"
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    placeholder="Optional (or Individual Learner)"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-slate-50/50 focus:bg-white focus:border-[#ea6d24] focus:ring-2 focus:ring-[#ea6d24]/20 outline-hidden text-sm transition-all"
                  />
                </div>
                <div>
                  <label htmlFor="fb-trainer" className="block text-xs font-bold text-[#152e4d] uppercase tracking-wider mb-1.5">
                    Trainer / Instructor Name
                  </label>
                  <input
                    id="fb-trainer"
                    type="text"
                    value={trainerName}
                    onChange={(e) => setTrainerName(e.target.value)}
                    placeholder="Optional"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-slate-50/50 focus:bg-white focus:border-[#ea6d24] focus:ring-2 focus:ring-[#ea6d24]/20 outline-hidden text-sm transition-all"
                  />
                </div>
                <div>
                  <label htmlFor="fb-batch" className="block text-xs font-bold text-[#152e4d] uppercase tracking-wider mb-1.5">
                    Batch / Training Date
                  </label>
                  <input
                    id="fb-batch"
                    type="text"
                    value={batchDate}
                    onChange={(e) => setBatchDate(e.target.value)}
                    placeholder="e.g. Dec 2026 Weekend Batch"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-slate-50/50 focus:bg-white focus:border-[#ea6d24] focus:ring-2 focus:ring-[#ea6d24]/20 outline-hidden text-sm transition-all"
                  />
                </div>
              </div>
            </section>

            {/* Section 2: Overall Experience & NPS */}
            <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-6">
              <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
                <div className="w-9 h-9 rounded-xl bg-[#ea6d24]/10 flex items-center justify-center text-[#ea6d24]">
                  <Award className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-[#152e4d]">2. Overall Experience &amp; Recommendation</h2>
                  <p className="text-xs text-slate-500">Rate how valuable this training was for your goals</p>
                </div>
              </div>

              <div className="space-y-2.5">
                <p className="text-sm font-semibold text-[#152e4d]">
                  How would you rate your overall experience? <span className="text-[#ea6d24]">*</span>
                </p>
                <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setOverallRating(star)}
                      className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-bold transition-all cursor-pointer ${
                        overallRating === star
                          ? 'bg-[#ea6d24] border-[#ea6d24] text-white shadow-sm'
                          : star < overallRating
                          ? 'bg-orange-50 border-orange-200 text-[#c24e0d]'
                          : 'bg-white border-slate-200 text-slate-600 hover:border-[#ea6d24]/60'
                      }`}
                    >
                      <Star
                        className={`w-4 h-4 ${
                          star <= overallRating ? 'fill-current' : 'text-slate-300'
                        }`}
                      />
                      <span>{star}</span>
                    </button>
                  ))}
                  {overallRating > 0 && (
                    <span className="text-sm font-bold text-[#152e4d] ml-1">
                      {RATING_LABELS[overallRating]}
                    </span>
                  )}
                </div>
              </div>

              <div className="space-y-2.5 pt-2 border-t border-slate-100">
                <p className="text-sm font-semibold text-[#152e4d]">
                  How likely are you to recommend Learnify Solutions to a colleague or friend?{' '}
                  <span className="text-[#ea6d24]">*</span>
                </p>
                <div className="grid grid-cols-6 sm:grid-cols-11 gap-1.5">
                  {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setNpsScore(num)}
                      className={`h-10 rounded-lg border text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                        npsScore === num
                          ? num >= 9
                            ? 'bg-emerald-600 border-emerald-600 text-white shadow-sm'
                            : num >= 7
                            ? 'bg-[#ea6d24] border-[#ea6d24] text-white shadow-sm'
                            : 'bg-[#152e4d] border-[#152e4d] text-white shadow-sm'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-[#152e4d]/50'
                      }`}
                    >
                      {num}
                    </button>
                  ))}
                </div>
                <div className="flex items-center justify-between text-[11px] font-medium text-slate-500">
                  <span>0 — Not at all likely</span>
                  <span>10 — Extremely likely</span>
                </div>
              </div>
            </section>

            {/* Section 3: Detailed Evaluation */}
            <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-5">
              <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
                <div className="w-9 h-9 rounded-xl bg-[#152e4d]/8 flex items-center justify-center text-[#152e4d]">
                  <Star className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-[#152e4d]">3. Training Quality Evaluation</h2>
                  <p className="text-xs text-slate-500">Rate each area from 1 (Poor) to 5 (Excellent)</p>
                </div>
              </div>

              <div>
                <StarRatingRow
                  id="rate-knowledge"
                  label="Instructor Subject Knowledge"
                  helper="Depth of real-world and technical expertise"
                  value={instructorKnowledge}
                  onChange={setInstructorKnowledge}
                />
                <StarRatingRow
                  id="rate-clarity"
                  label="Clarity & Communication"
                  helper="How clearly concepts & Q&As were explained"
                  value={instructorClarity}
                  onChange={setInstructorClarity}
                />
                <StarRatingRow
                  id="rate-labs"
                  label="Hands-on Labs & Practical Examples"
                  helper="Relevance of live demos, exercises & scenarios"
                  value={handsOnLabs}
                  onChange={setHandsOnLabs}
                />
                <StarRatingRow
                  id="rate-material"
                  label="Course Content & Study Material"
                  helper="Structure, accuracy & exam alignment"
                  value={courseMaterial}
                  onChange={setCourseMaterial}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2 border-t border-slate-100">
                <div className="space-y-2">
                  <p className="text-sm font-semibold text-[#152e4d]">
                    How was the pace &amp; timing? <span className="text-[#ea6d24]">*</span>
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {(['Too Slow', 'Just Right', 'Too Fast'] as const).map((option) => (
                      <button
                        key={option}
                        type="button"
                        onClick={() => setPaceAndTiming(option)}
                        className={`px-3.5 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                          paceAndTiming === option
                            ? 'bg-[#152e4d] border-[#152e4d] text-white shadow-xs'
                            : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-[#152e4d]/50'
                        }`}
                      >
                        {option}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-sm font-semibold text-[#152e4d]">
                    Confidence level after training
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {(['Very Confident', 'Somewhat Confident', 'Need More Practice'] as const).map(
                      (option) => (
                        <button
                          key={option}
                          type="button"
                          onClick={() => setConfidenceGain(option)}
                          className={`px-3.5 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                            confidenceGain === option
                              ? 'bg-[#152e4d] border-[#152e4d] text-white shadow-xs'
                              : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-[#152e4d]/50'
                          }`}
                        >
                          {option}
                        </button>
                      )
                    )}
                  </div>
                </div>
              </div>
            </section>

            {/* Section 4: Open Comments & Consent */}
            <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-5">
              <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
                <div className="w-9 h-9 rounded-xl bg-[#ea6d24]/10 flex items-center justify-center text-[#ea6d24]">
                  <MessageSquareText className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-[#152e4d]">4. Your Comments &amp; Suggestions</h2>
                  <p className="text-xs text-slate-500">Optional — share highlights or anything we can do better</p>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <label htmlFor="fb-well" className="block text-sm font-semibold text-[#152e4d] mb-1.5">
                    What did you like most about this training?
                  </label>
                  <textarea
                    id="fb-well"
                    rows={3}
                    value={whatWentWell}
                    onChange={(e) => setWhatWentWell(e.target.value)}
                    placeholder="e.g. Live troubleshooting labs, trainer's clear real-world explanations, exam tips..."
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 bg-slate-50/50 focus:bg-white focus:border-[#ea6d24] focus:ring-2 focus:ring-[#ea6d24]/20 outline-hidden text-sm transition-all resize-y"
                  />
                </div>

                <div>
                  <label htmlFor="fb-improve" className="block text-sm font-semibold text-[#152e4d] mb-1.5">
                    Any suggestions to make future cohorts even better?
                  </label>
                  <textarea
                    id="fb-improve"
                    rows={3}
                    value={improvementSuggestions}
                    onChange={(e) => setImprovementSuggestions(e.target.value)}
                    placeholder="Share any topics, lab time, or scheduling improvements you'd recommend..."
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 bg-slate-50/50 focus:bg-white focus:border-[#ea6d24] focus:ring-2 focus:ring-[#ea6d24]/20 outline-hidden text-sm transition-all resize-y"
                  />
                </div>

                <label className="flex items-start gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer hover:border-[#ea6d24]/50 transition-colors">
                  <input
                    type="checkbox"
                    checked={testimonialConsent}
                    onChange={(e) => setTestimonialConsent(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-[#ea6d24] rounded cursor-pointer shrink-0"
                  />
                  <span className="text-xs text-slate-600 leading-relaxed">
                    I give Learnify Solutions permission to share my review (first name / role only — never my email) as a student testimonial.
                  </span>
                </label>
              </div>
            </section>

            {/* Error Notice */}
            {error && (
              <div
                role="alert"
                className="rounded-xl bg-red-50 border border-red-200 text-red-700 px-4 py-3 text-sm font-medium"
              >
                {error}
              </div>
            )}

            {/* Submit Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
              <p className="text-xs text-slate-500">
                Progress: <strong className="text-[#152e4d]">{progressPct}% complete</strong> · Your response is kept confidential.
              </p>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl bg-[#ea6d24] hover:bg-[#d55e1b] disabled:opacity-60 text-white font-bold text-sm shadow-md transition-all cursor-pointer min-h-[48px]"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Submitting Feedback...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>Submit Training Feedback</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </main>

      <footer className="py-6 text-center text-xs text-slate-400">
        © {new Date().getFullYear()} Learnify Solutions · Confidential Student Feedback Form
      </footer>
    </div>
  );
};
