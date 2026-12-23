import { CmsData, LeadSubmission, Course, BlogSummary, BlogPost, TrainingFeedbackSubmission } from '../types';
import { initialCmsData } from '../data/defaultCmsData';
import { getSupabase, isSupabaseConfigured } from '../lib/supabase';

export async function fetchCmsData(): Promise<CmsData> {
  try {
    const res = await fetch('/api/cms');
    if (res.ok) {
      const json = await res.json();
      if (json.success && json.data) {
        return {
          ...initialCmsData,
          ...json.data,
        };
      }
    }
  } catch (err) {
    console.warn('Backend API fetch notice:', err);
  }

  if (isSupabaseConfigured) {
    try {
      const supabase = await getSupabase();
      if (supabase) {
        const { data, error } = await supabase
          .from('learnify_cms')
          .select('*')
          .or('id.eq.singleton,id.eq.main')
          .limit(1)
          .maybeSingle();

        if (!error && data) {
          const payload = data.data || data.section_data;
          if (payload && typeof payload === 'object') {
            return {
              ...initialCmsData,
              ...payload,
            } as CmsData;
          }
        }
      }
    } catch (err) {
      console.warn('Supabase fallback notice:', err);
    }
  }

  return initialCmsData;
}

export async function updateCmsData(updates: Partial<CmsData>): Promise<CmsData> {
  if (isSupabaseConfigured) {
    try {
      const supabase = await getSupabase();
      if (supabase) {
        const { error } = await supabase.from('learnify_cms').upsert({
          id: 'singleton',
          data: updates,
          updated_at: new Date().toISOString(),
        });
        if (error) console.warn('Supabase direct update notice:', error.message);
      }
    } catch (err) {
      console.warn('Supabase update failed:', err);
    }
  }

  const token = localStorage.getItem('learnify_admin_token');
  const res = await fetch('/api/cms', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(updates),
  });

  if (!res.ok) {
    throw new Error('Failed to update CMS');
  }

  const json = await res.json();
  return json.data;
}

export async function resetCmsData(): Promise<CmsData> {
  const token = localStorage.getItem('learnify_admin_token');
  const res = await fetch('/api/cms/reset', {
    method: 'POST',
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  if (!res.ok) throw new Error('Failed to reset CMS');
  const json = await res.json();
  return json.data;
}

// Lightweight Blog Index & On-Demand Detail API (keeps frontend bundle fast)
export async function fetchBlogSummaries(params?: {
  region?: string;
  topic?: string;
  search?: string;
  limit?: number;
}): Promise<BlogSummary[]> {
  try {
    const qs = new URLSearchParams();
    if (params?.region && params.region !== 'all') qs.set('region', params.region);
    if (params?.topic && params.topic !== 'all') qs.set('topic', params.topic);
    if (params?.search) qs.set('search', params.search);
    if (params?.limit) qs.set('limit', String(params.limit));

    const url = `/api/blogs${qs.toString() ? `?${qs.toString()}` : ''}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    if (json.success && Array.isArray(json.summaries)) {
      return json.summaries as BlogSummary[];
    }
  } catch (err) {
    console.warn('Blog summaries API notice:', err);
  }
  return [];
}

export async function fetchBlogDetail(slug: string): Promise<BlogPost | null> {
  try {
    const res = await fetch(`/api/blogs/${encodeURIComponent(slug)}`);
    if (!res.ok) return null;
    const json = await res.json();
    if (json.success && json.post) {
      return json.post as BlogPost;
    }
  } catch (err) {
    console.warn('Blog detail API notice:', err);
  }
  return null;
}

export async function saveBlogPost(
  post: BlogPost,
  isUpdate: boolean = false
): Promise<{ post: BlogPost; summaries: BlogSummary[] }> {
  const token = localStorage.getItem('learnify_admin_token');
  const endpoint = isUpdate ? `/api/blogs/${encodeURIComponent(post.slug)}` : '/api/blogs';
  const method = isUpdate ? 'PUT' : 'POST';

  const res = await fetch(endpoint, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(post),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to save blog post');
  }
  const json = await res.json();
  return {
    post: json.post,
    summaries: json.summaries || [],
  };
}

export async function deleteBlogPost(slug: string): Promise<BlogSummary[]> {
  const token = localStorage.getItem('learnify_admin_token');
  const res = await fetch(`/api/blogs/${encodeURIComponent(slug)}`, {
    method: 'DELETE',
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to delete blog post');
  }
  const json = await res.json();
  return json.summaries || [];
}

export async function submitLead(
  lead: Omit<LeadSubmission, 'id' | 'createdAt'>
): Promise<{ success: boolean; message: string }> {
  const res = await fetch('/api/leads', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(lead),
  });

  if (!res.ok) {
    const errorJson = await res.json().catch(() => ({}));
    throw new Error(errorJson.error || 'Failed to submit lead inquiry');
  }

  return res.json();
}

export async function submitTrainingFeedback(
  feedback: Omit<TrainingFeedbackSubmission, 'id' | 'createdAt'>
): Promise<{ success: boolean; message: string; storedIn?: string }> {
  const res = await fetch('/api/feedback', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(feedback),
  });

  if (!res.ok) {
    const errorJson = await res.json().catch(() => ({}));
    throw new Error(errorJson.error || 'Failed to submit training feedback');
  }

  return res.json();
}

export async function fetchTrainingFeedback(): Promise<TrainingFeedbackSubmission[]> {
  try {
    const token = localStorage.getItem('learnify_admin_token');
    if (!token) return [];
    const res = await fetch('/api/feedback', {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    if (!res.ok) throw new Error('Failed to fetch training feedback');
    const json = await res.json();
    return json.feedback || [];
  } catch (err) {
    console.error(err);
    return [];
  }
}

export async function fetchLeads(): Promise<LeadSubmission[]> {
  try {
    const token = localStorage.getItem('learnify_admin_token');
    if (!token) return [];

    const res = await fetch('/api/leads', {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    if (!res.ok) throw new Error('Failed to fetch leads');
    const json = await res.json();
    return json.leads || [];
  } catch (err) {
    console.error(err);
    return [];
  }
}

export async function fetchCourses(
  domain?: string,
  search?: string,
  isCiscoAuthorized?: boolean
): Promise<Course[]> {
  try {
    const params = new URLSearchParams();
    if (domain) params.set('domain', domain);
    if (search) params.set('search', search);
    if (isCiscoAuthorized) params.set('catalog', 'enterprise');

    const res = await fetch(`/api/courses?${params.toString()}`);
    if (!res.ok) throw new Error('Failed to fetch courses');
    const json = await res.json();
    if (json.courses && json.courses.length > 0) {
      return json.courses;
    }
  } catch (err) {
    console.warn('Courses API notice:', err);
  }

  try {
    const mod = await import('../data/coursesData');
    return mod.sampleCourses;
  } catch {
    return [];
  }
}

export async function createCourse(
  courseData: Partial<Course>
): Promise<{ success: boolean; course: Course; courses: Course[] }> {
  const token = localStorage.getItem('learnify_admin_token');
  const res = await fetch('/api/courses', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(courseData),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to create course');
  }
  return res.json();
}

export async function updateCourse(
  id: string,
  updates: Partial<Course>
): Promise<{ success: boolean; course: Course; courses: Course[] }> {
  const token = localStorage.getItem('learnify_admin_token');
  const res = await fetch(`/api/courses/${id}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(updates),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to update course');
  }
  return res.json();
}

export async function deleteCourse(
  id: string
): Promise<{ success: boolean; courses: Course[] }> {
  const token = localStorage.getItem('learnify_admin_token');
  const res = await fetch(`/api/courses/${id}`, {
    method: 'DELETE',
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to delete course');
  }
  return res.json();
}

export async function uploadCourseImage(payload: {
  imageUrl?: string;
  base64Data?: string;
  fileName?: string;
}): Promise<string> {
  const token = localStorage.getItem('learnify_admin_token');
  const res = await fetch('/api/upload-image', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Failed to process image');
  const json = await res.json();
  return json.url;
}

export async function uploadSyllabusPdf(payload: {
  syllabusUrl?: string;
  base64Data?: string;
  fileName?: string;
  fileSize?: string;
}): Promise<{ url: string; fileName: string; fileSize: string }> {
  const token = localStorage.getItem('learnify_admin_token');
  const res = await fetch('/api/upload-syllabus', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to upload syllabus PDF');
  }
  const json = await res.json();
  return {
    url: json.url,
    fileName: json.fileName,
    fileSize: json.fileSize,
  };
}

export async function getSupabaseStatus(): Promise<{
  configured: boolean;
  supabaseUrl: string | null;
  sqlSchema: string;
}> {
  try {
    const token = localStorage.getItem('learnify_admin_token');
    const res = await fetch('/api/supabase/status', {
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
    if (!res.ok) throw new Error('Failed to get status');
    return res.json();
  } catch (err) {
    return {
      configured: false,
      supabaseUrl: null,
      sqlSchema: '',
    };
  }
}
