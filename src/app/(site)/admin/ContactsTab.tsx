import ContactStatusForm from "./ContactStatusForm";
import CopyEmailButton from "./CopyEmailButton";
import {
  ADMIN_TAB_PARAM,
  CONTACT_KIND_PARAM,
  CONTACT_UNHANDLED_PARAM,
  adminTabHref,
  contactAnchorId,
  type ContactResult,
} from "./admin-params";
import { formatNumber } from "./metrics";
import {
  ADMIN_CONTACTS_LIMIT,
  getAdminContacts,
  type AdminContact,
  type ContactFilter,
} from "@/lib/admin-contacts";
import {
  CONTACT_KINDS,
  CONTACT_STATUS_LABELS,
  contactKindLabel,
  isUnhandledContactStatus,
  type ContactStatus,
} from "@/lib/contact";

const EXCERPT_LENGTH = 100;
// mailto の URL が長すぎるとメールアプリが開かないことがあるので、引用は先頭だけにする
const QUOTE_LENGTH = 300;

const dateTimeFmt = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});
const formatDateTime = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : dateTimeFmt.format(date);
};

const excerpt = (message: string) => {
  const flat = message.replace(/\s+/g, " ").trim();
  return flat.length > EXCERPT_LENGTH ? `${flat.slice(0, EXCERPT_LENGTH)}…` : flat;
};

// 宛先・件名・本文（あいさつと元の文の引用）入りの mailto
function replyHref(contact: AdminContact): string {
  const subject = `【BEE log】お問い合わせへのご返信（${contactKindLabel(contact.kind)}）`;
  const original =
    contact.message.length > QUOTE_LENGTH ? `${contact.message.slice(0, QUOTE_LENGTH)}…（以下略）` : contact.message;
  const quoted = original
    .split(/\r?\n/)
    .map((line) => `> ${line}`)
    .join("\n");
  const body = [
    `${contact.name} 様`,
    "",
    "BEE log 運営です。お問い合わせありがとうございます。",
    "",
    "",
    "",
    `${formatDateTime(contact.createdAt)} にいただいたお問い合わせ:`,
    quoted,
  ].join("\n");
  // @ はそのまま残す（%40 にすると宛先を読めないメールアプリがある）
  const to = encodeURIComponent(contact.email).replace(/%40/g, "@");
  return `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body.replace(/\r?\n/g, "\r\n"))}`;
}

const STATUS_CHIP: Record<ContactStatus, string> = {
  new: "bg-[#FCBC2A] text-[#092040]",
  in_progress: "border border-[#092040] text-[#092040]",
  done: "border border-gray-200 text-navy-sub",
  spam: "border border-gray-200 text-navy-sub",
};

function StatusChip({ status }: { status: ContactStatus }) {
  return (
    <span className={`inline-flex h-6 shrink-0 items-center rounded px-2 text-xs font-bold leading-none ${STATUS_CHIP[status]}`}>
      {CONTACT_STATUS_LABELS[status]}
    </span>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-3">
      <dt className="shrink-0 text-xs font-bold text-navy-sub sm:w-28 sm:pt-0.5">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}

const BUTTON_PRIMARY =
  "inline-flex items-center rounded-md bg-[#092040] px-3 py-1.5 text-sm font-bold text-white transition-colors duration-fast ease-enter hover:bg-[#092040]/85";

function ContactItem({ contact, filter, open }: { contact: AdminContact; filter: ContactFilter; open: boolean }) {
  const unhandled = isUnhandledContactStatus(contact.status);
  const receivedAt = formatDateTime(contact.createdAt);
  return (
    <li id={contactAnchorId(contact.id)} className="scroll-mt-4">
      <details open={open} className="group rounded-lg border border-gray-200 bg-white">
        <summary className="group/summary flex cursor-pointer list-none items-start gap-3 rounded-lg p-4 sm:p-5 [&::-webkit-details-marker]:hidden">
          <span
            aria-hidden="true"
            className="mt-1 inline-block w-3 shrink-0 text-xs text-navy-sub transition-transform duration-fast ease-enter motion-reduce:transition-none group-open:rotate-90"
          >
            ▶
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <StatusChip status={contact.status} />
              <span className="text-xs font-bold text-navy-sub">{contactKindLabel(contact.kind)}</span>
              <span className="font-bold text-[#092040] underline decoration-transparent underline-offset-4 transition-colors duration-fast ease-enter group-hover/summary:decoration-[#092040]/30">
                {contact.name}
              </span>
              <time dateTime={contact.createdAt} className="text-xs tabular-nums text-navy-sub sm:ml-auto">
                {receivedAt}
              </time>
            </span>
            <span className="mt-1.5 block truncate text-sm text-navy-sub group-open:hidden">{excerpt(contact.message)}</span>
          </span>
        </summary>
        <div className="border-t border-gray-200 px-4 pb-5 pt-4 sm:px-5 sm:pl-11">
          <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-[#092040]">{contact.message}</p>
          <dl className="mt-5 space-y-2 text-sm">
            <Field label="メール">
              <span className="select-all">{contact.email}</span>
            </Field>
            {contact.organization && <Field label="団体名">{contact.organization}</Field>}
            {contact.activityUrl && (
              <Field label="活動のURL">
                <a
                  href={contact.activityUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#092040] underline decoration-[#092040]/30 underline-offset-4 transition-colors duration-fast ease-enter hover:decoration-[#092040]"
                >
                  {contact.activityUrl}
                </a>
              </Field>
            )}
            <Field label="受信">
              <span className="tabular-nums">{receivedAt}</span>
            </Field>
            {contact.resolvedAt && (
              <Field label={`${CONTACT_STATUS_LABELS[contact.status]}にした日時`}>
                <span className="tabular-nums">{formatDateTime(contact.resolvedAt)}</span>
              </Field>
            )}
            {!contact.notifiedAt && (
              <Field label="LINE通知">
                <span className="text-navy-sub">届いていません（送信失敗か未設定）</span>
              </Field>
            )}
          </dl>
          <div className="mt-5 flex flex-wrap items-start gap-x-3 gap-y-3">
            <a href={replyHref(contact)} className={BUTTON_PRIMARY}>
              メールで返信
            </a>
            <CopyEmailButton email={contact.email} />
            <div className="sm:ml-auto">
              <ContactStatusForm id={contact.id} unhandled={unhandled} filter={filter} />
            </div>
          </div>
        </div>
      </details>
    </li>
  );
}

function FilterForm({ filter }: { filter: ContactFilter }) {
  const active = filter.kind !== null || filter.unhandledOnly;
  return (
    <form
      action="/admin"
      method="get"
      className="mb-4 flex flex-wrap items-end gap-x-4 gap-y-3 rounded-lg border border-gray-200 bg-white p-4"
    >
      <input type="hidden" name={ADMIN_TAB_PARAM} value="contact" />
      <div className="flex flex-col gap-1">
        <label htmlFor="contact-kind" className="text-xs font-bold text-navy-sub">
          種類
        </label>
        <select
          id="contact-kind"
          name={CONTACT_KIND_PARAM}
          defaultValue={filter.kind ?? ""}
          className="h-9 rounded-md border border-gray-200 bg-white px-2 text-sm text-[#092040]"
        >
          <option value="">すべて</option>
          {CONTACT_KINDS.map((kind) => (
            <option key={kind.value} value={kind.value}>
              {kind.label}
            </option>
          ))}
        </select>
      </div>
      <label className="flex h-9 items-center gap-2 text-sm font-bold text-[#092040]">
        <input
          type="checkbox"
          name={CONTACT_UNHANDLED_PARAM}
          value="1"
          defaultChecked={filter.unhandledOnly}
          className="h-4 w-4 accent-[#092040]"
        />
        未対応のみ
      </label>
      <div className="flex items-center gap-3">
        <button type="submit" className={`h-9 ${BUTTON_PRIMARY}`}>
          絞り込む
        </button>
        {active && (
          <a
            href={adminTabHref("contact")}
            className="text-sm text-navy-sub underline decoration-[#092040]/30 underline-offset-4 transition-colors duration-fast ease-enter hover:decoration-[#092040]"
          >
            解除
          </a>
        )}
      </div>
    </form>
  );
}

const RESULT_MESSAGES: Record<ContactResult, string> = {
  done: "対応済みにしました",
  new: "未対応に戻しました",
  error: "更新できませんでした。時間をおいてもう一度お試しください",
};

export default async function ContactsTab({
  filter,
  result,
  openedId,
}: {
  filter: ContactFilter;
  result: ContactResult | null;
  openedId: string | null;
}) {
  const contacts = await getAdminContacts(filter);

  return (
    <section aria-labelledby="contacts-heading">
      <h2 id="contacts-heading" className="sr-only">
        お問い合わせ一覧
      </h2>
      <FilterForm filter={filter} />
      {result && (
        <p
          role={result === "error" ? "alert" : "status"}
          className="mb-3 rounded-lg border border-gray-200 bg-white px-4 py-3 text-sm font-bold text-[#092040]"
        >
          {RESULT_MESSAGES[result]}
          {result !== "error" && openedId && contacts !== null && !contacts.some((contact) => contact.id === openedId) && (
            <span className="ml-2 font-normal text-navy-sub">（今の絞り込みの一覧からは外れました）</span>
          )}
        </p>
      )}
      {contacts === null ? (
        <p role="alert" className="rounded-lg border border-gray-200 bg-white py-8 text-center text-sm text-navy-sub">
          お問い合わせを読み込めませんでした。時間をおいて再読み込みしてください。
        </p>
      ) : contacts.length === 0 ? (
        <p className="rounded-lg border border-gray-200 bg-white py-8 text-center text-sm text-navy-sub">
          {filter.kind !== null || filter.unhandledOnly ? "条件に合うお問い合わせはありません" : "お問い合わせはまだありません"}
        </p>
      ) : (
        <>
          <p className="mb-3 text-sm text-navy-sub">
            {formatNumber(contacts.length)}件
            {contacts.length >= ADMIN_CONTACTS_LIMIT && `（新しい順に${formatNumber(ADMIN_CONTACTS_LIMIT)}件まで表示）`}
          </p>
          <ul className="space-y-2">
            {contacts.map((contact) => (
              <ContactItem key={contact.id} contact={contact} filter={filter} open={contact.id === openedId} />
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
