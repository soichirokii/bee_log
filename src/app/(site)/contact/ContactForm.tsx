"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import ArrowCapsule from "@/app/components/ArrowCapsule";
import { PRIMARY_BUTTON_CLASS } from "@/constants/buttons";
import Link from "next/link";
import Script from "next/script";
import { CATEGORY_TAG_CLASS } from "@/constants/categories";
import { CONTACT_KINDS, CONTACT_LIMITS, isContactKind, validateContactInput, type ContactErrors, type ContactField, type ContactKind } from "@/lib/contact";

const TURNSTILE_SCRIPT_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

const INPUT_CLASS =
  "w-full border-2 border-[#092040] bg-[#FFFFF0] rounded-xl px-4 py-3 text-[#092040] text-base";
const LABEL_CLASS = "flex items-center gap-2 text-[#092040] font-bold text-sm mb-2";
const ERROR_CLASS = "text-[#EF4444] text-xs mt-1.5";

const MESSAGES = {
  rateLimited: "短い時間に送信が続いたため受け付けを止めている。時間をおいて送信できる。",
  failed: "送信できなかった。時間をおいてもう一度送信できる。",
  turnstilePending: "送信前の確認が終わっていない。数秒待ってから送信できる。",
} as const;

type FormState = {
  kind: ContactKind | "";
  name: string;
  email: string;
  organization: string;
  activityUrl: string;
  message: string;
  privacyAgreed: boolean;
};

const INITIAL_STATE: FormState = {
  kind: "",
  name: "",
  email: "",
  organization: "",
  activityUrl: "",
  message: "",
  privacyAgreed: false,
};

type ContactResponse = { ok: boolean; errors?: ContactErrors };

function RequiredMark({ optional = false }: { optional?: boolean }) {
  return <span className="text-[#092040]/60 text-xs font-medium">{optional ? "任意" : "必須"}</span>;
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className={ERROR_CLASS}>
      {message}
    </p>
  );
}

export default function ContactForm() {
  const [form, setForm] = useState<FormState>(INITIAL_STATE);
  const [errors, setErrors] = useState<ContactErrors>({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [scriptReady, setScriptReady] = useState(false);
  const turnstileRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | undefined>(undefined);
  const websiteRef = useRef<HTMLInputElement>(null);

  // 別ページから戻ってきたときは、スクリプトが読み込み済みで onLoad が呼ばれない
  useEffect(() => {
    if (window.turnstile) setScriptReady(true);
  }, []);

  useEffect(() => {
    const container = turnstileRef.current;
    const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
    if (!scriptReady || done || !container || !siteKey || !window.turnstile) return;

    const widgetId = window.turnstile.render(container, {
      sitekey: siteKey,
      language: "ja",
      callback: (token) => setTurnstileToken(token),
      "expired-callback": () => setTurnstileToken(""),
      "error-callback": () => setTurnstileToken(""),
    });
    widgetIdRef.current = widgetId;

    return () => {
      if (widgetId) window.turnstile?.remove(widgetId);
      widgetIdRef.current = undefined;
    };
  }, [scriptReady, done]);

  // 「掲載を依頼する」などのリンク（/contact?kind=listing）から来たら、種類を選んだ状態にする。先に自分で選んでいたら変えない
  useEffect(() => {
    const kind = new URLSearchParams(window.location.search).get("kind");
    if (isContactKind(kind)) setForm((prev) => (prev.kind ? prev : { ...prev, kind }));
  }, []);

  const resetTurnstile = useCallback(() => {
    setTurnstileToken("");
    if (widgetIdRef.current) window.turnstile?.reset(widgetIdRef.current);
  }, []);

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (key in errors) setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const selectKind = (kind: ContactKind) => {
    // 掲載依頼以外に切り替えたら、活動URLの値を消す
    setForm((prev) => ({ ...prev, kind, activityUrl: kind === "listing" ? prev.activityUrl : "" }));
    setErrors((prev) => ({ ...prev, kind: undefined, activityUrl: undefined }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    setFormError("");

    const result = validateContactInput(form);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setErrors({});
    if (!turnstileToken) {
      setFormError(MESSAGES.turnstilePending);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          turnstileToken,
          website: websiteRef.current?.value ?? "",
        }),
      });
      const data = (await res.json().catch(() => ({ ok: false }))) as ContactResponse;

      if (res.ok && data.ok) {
        setDone(true);
        return;
      }
      if (res.status === 400 && data.errors) setErrors(data.errors);
      else setFormError(res.status === 429 ? MESSAGES.rateLimited : MESSAGES.failed);
      resetTurnstile();
    } catch {
      setFormError(MESSAGES.failed);
      resetTurnstile();
    } finally {
      setSubmitting(false);
    }
  };

  if (done) {
    return (
      <p role="status" className="text-[#092040] text-base leading-relaxed border-2 border-[#092040] rounded-xl px-5 py-4">
        送信が完了しました！担当者より返信させていただきます🐝
      </p>
    );
  }

  const describedBy = (field: ContactField) => (errors[field] ? `${field}-error` : undefined);

  return (
    <>
      <Script src={TURNSTILE_SCRIPT_SRC} strategy="afterInteractive" onLoad={() => setScriptReady(true)} />

      <form onSubmit={handleSubmit} noValidate className="relative flex flex-col gap-7">
        {/* 種類 */}
        <fieldset aria-describedby={describedBy("kind")}>
          <legend className={LABEL_CLASS}>
            種類 <RequiredMark />
          </legend>
          <div className="flex flex-wrap gap-2">
            {CONTACT_KINDS.map((item) => (
              <label key={item.value} className="cursor-pointer">
                <input
                  type="radio"
                  name="kind"
                  value={item.value}
                  checked={form.kind === item.value}
                  onChange={() => selectKind(item.value)}
                  className="peer sr-only"
                />
                <span
                  className={`${CATEGORY_TAG_CLASS} inline-block text-sm peer-checked:bg-[#FCBC2A] peer-checked:font-bold peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#092040] peer-focus-visible:shadow-[0_0_0_6px_#FCBC2A]`}
                >
                  {item.label}
                </span>
              </label>
            ))}
          </div>
          <FieldError id="kind-error" message={errors.kind} />
        </fieldset>

        {/* お名前 */}
        <div>
          <label htmlFor="contact-name" className={LABEL_CLASS}>
            お名前 <RequiredMark />
          </label>
          <input
            id="contact-name"
            type="text"
            autoComplete="name"
            maxLength={CONTACT_LIMITS.name}
            value={form.name}
            onChange={(e) => update("name", e.target.value)}
            aria-invalid={Boolean(errors.name)}
            aria-describedby={describedBy("name")}
            className={INPUT_CLASS}
          />
          <FieldError id="name-error" message={errors.name} />
        </div>

        {/* メールアドレス */}
        <div>
          <label htmlFor="contact-email" className={LABEL_CLASS}>
            メールアドレス <RequiredMark />
          </label>
          <input
            id="contact-email"
            type="email"
            autoComplete="email"
            maxLength={CONTACT_LIMITS.email}
            value={form.email}
            onChange={(e) => update("email", e.target.value)}
            aria-invalid={Boolean(errors.email)}
            aria-describedby={describedBy("email")}
            className={INPUT_CLASS}
          />
          <FieldError id="email-error" message={errors.email} />
        </div>

        {/* 所属 */}
        <div>
          <label htmlFor="contact-organization" className={LABEL_CLASS}>
            所属 <RequiredMark optional />
          </label>
          <input
            id="contact-organization"
            type="text"
            autoComplete="organization"
            maxLength={CONTACT_LIMITS.organization}
            value={form.organization}
            onChange={(e) => update("organization", e.target.value)}
            aria-invalid={Boolean(errors.organization)}
            aria-describedby={describedBy("organization")}
            className={INPUT_CLASS}
          />
          <FieldError id="organization-error" message={errors.organization} />
        </div>

        {/* 活動URL（掲載依頼のときだけ） */}
        {form.kind === "listing" && (
          <div>
            <label htmlFor="contact-activity-url" className={LABEL_CLASS}>
              活動のURL <RequiredMark />
            </label>
            <input
              id="contact-activity-url"
              type="url"
              inputMode="url"
              placeholder="https://"
              maxLength={CONTACT_LIMITS.activityUrl}
              value={form.activityUrl}
              onChange={(e) => update("activityUrl", e.target.value)}
              aria-invalid={Boolean(errors.activityUrl)}
              aria-describedby={describedBy("activityUrl")}
              className={INPUT_CLASS}
            />
            <FieldError id="activityUrl-error" message={errors.activityUrl} />
          </div>
        )}

        {/* 本文 */}
        <div>
          <label htmlFor="contact-message" className={LABEL_CLASS}>
            本文 <RequiredMark />
          </label>
          <textarea
            id="contact-message"
            rows={8}
            maxLength={CONTACT_LIMITS.message}
            value={form.message}
            onChange={(e) => update("message", e.target.value)}
            aria-invalid={Boolean(errors.message)}
            aria-describedby={describedBy("message")}
            className={`${INPUT_CLASS} leading-relaxed`}
          />
          <FieldError id="message-error" message={errors.message} />
        </div>

        {/* honeypot: 人には見えない欄。display:none にすると bot に見分けられるので画面外に置く */}
        <div className="absolute -left-[9999px] top-0" aria-hidden="true">
          <label htmlFor="contact-website">Website</label>
          <input ref={websiteRef} id="contact-website" name="website" type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
        </div>

        {/* 同意 */}
        <div>
          <label className="flex items-center gap-2.5 text-[#092040] text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={form.privacyAgreed}
              onChange={(e) => update("privacyAgreed", e.target.checked)}
              aria-invalid={Boolean(errors.privacyAgreed)}
              aria-describedby={describedBy("privacyAgreed")}
              className="w-5 h-5 accent-[#092040] shrink-0"
            />
            <span>
              <Link href="/privacy" className="font-bold underline underline-offset-2 text-link">
                プライバシーポリシー
              </Link>
              に同意する
            </span>
          </label>
          <FieldError id="privacyAgreed-error" message={errors.privacyAgreed} />
        </div>

        {/* Turnstile */}
        <div ref={turnstileRef} />

        {formError && (
          <p role="alert" className="text-[#EF4444] text-sm">
            {formError}
          </p>
        )}

        <div>
          <button
            type="submit"
            disabled={submitting}
            className={`${PRIMARY_BUTTON_CLASS} disabled:opacity-60 disabled:cursor-not-allowed`}
          >
            {submitting ? "送信中" : "送信する"}
            {/* 送信中（disabled）は ArrowCapsuleMotion が入れ替えない */}
            <ArrowCapsule />
          </button>
        </div>
      </form>
    </>
  );
}
