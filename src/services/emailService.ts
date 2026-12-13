import emailjs from '@emailjs/browser';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';

export type LoginEmailPayload = {
  email: string;
  displayName?: string | null;
  role?: string;
};

function loginEmailContent(payload: LoginEmailPayload) {
  const name = payload.displayName || payload.email.split('@')[0] || 'User';
  const role = payload.role ?? 'tenant';
  const time = new Date().toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short'
  });

  const subject = 'Welcome back to Rentora — login successful';
  const text = `Hi ${name},

You have successfully signed in to Rentora as ${role}.

Login time: ${time}

If this was not you, please reset your password and contact support immediately.

— Rentora Team`;

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; color: #111;">
      <h2 style="color: #10b981;">Welcome back to Rentora</h2>
      <p>Hi <strong>${name}</strong>,</p>
      <p>You have successfully signed in as <strong>${role}</strong>.</p>
      <p style="background: #f8fafc; padding: 12px; border-radius: 8px;">
        <strong>Login time:</strong> ${time}
      </p>
      <p style="font-size: 13px; color: #64748b;">
        If this was not you, reset your password and contact support.
      </p>
      <p style="margin-top: 24px;">— Rentora Team</p>
    </div>
  `;

  return { name, role, time, subject, text, html };
}

/** Queue email for Firebase Extension "Trigger Email from Firestore" (collection: mail) */
async function queueLoginEmailFirestore(payload: LoginEmailPayload) {
  const { subject, text, html } = loginEmailContent(payload);
  if (!payload.email) return { ok: false as const, method: 'firestore', reason: 'no_email' };

  await addDoc(collection(db, 'mail'), {
    to: payload.email,
    message: { subject, text, html },
    type: 'login',
    createdAt: serverTimestamp()
  });
  return { ok: true as const, method: 'firestore' };
}

/** Send via EmailJS (configure VITE_EMAILJS_* in .env) */
async function sendLoginEmailEmailJS(payload: LoginEmailPayload) {
  const serviceId = import.meta.env.VITE_EMAILJS_SERVICE_ID;
  const templateId = import.meta.env.VITE_EMAILJS_TEMPLATE_ID;
  const publicKey = import.meta.env.VITE_EMAILJS_PUBLIC_KEY;

  if (!serviceId || !templateId || !publicKey) {
    return { ok: false as const, method: 'emailjs', reason: 'not_configured' };
  }
  if (!payload.email) {
    return { ok: false as const, method: 'emailjs', reason: 'no_email' };
  }

  const { name, role, time, subject } = loginEmailContent(payload);

  await emailjs.send(
    serviceId,
    templateId,
    {
      to_email: payload.email,
      user_email: payload.email,
      user_name: name,
      user_role: role,
      login_time: time,
      subject,
      app_name: 'Rentora'
    },
    { publicKey }
  );

  return { ok: true as const, method: 'emailjs' };
}

/**
 * Sends a login notification email once per session.
 * Tries EmailJS first, then Firestore mail queue (Firebase Trigger Email extension).
 */
export async function sendLoginNotificationEmail(payload: LoginEmailPayload) {
  const mode = import.meta.env.VITE_EMAIL_PROVIDER || 'emailjs';

  try {
    if (mode === 'firestore' || mode === 'both') {
      const fs = await queueLoginEmailFirestore(payload);
      if (fs.ok) return fs;
    }

    if (mode === 'emailjs' || mode === 'both') {
      const ej = await sendLoginEmailEmailJS(payload);
      if (ej.ok) return ej;
      if (mode === 'emailjs') return ej;
    }

    return { ok: false as const, method: 'none', reason: 'not_configured' };
  } catch (err) {
    console.error('Login email failed:', err);
    return { ok: false as const, method: 'error', reason: String(err) };
  }
}

export function isLoginEmailConfigured(): boolean {
  const provider = import.meta.env.VITE_EMAIL_PROVIDER || 'emailjs';
  if (provider === 'firestore') return true;
  return Boolean(
    import.meta.env.VITE_EMAILJS_SERVICE_ID &&
      import.meta.env.VITE_EMAILJS_TEMPLATE_ID &&
      import.meta.env.VITE_EMAILJS_PUBLIC_KEY
  );
}
