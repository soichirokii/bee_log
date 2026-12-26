import { BASE_URL } from "@/constants/site";
import { cloudinaryImage, IMAGE_WIDTH, isCloudinaryUrl } from "@/lib/cloudinary-url";
import { getEventLocation } from "@/lib/event-location";
import { isFree } from "@/lib/fee";
import { ORGANIZATION_ID } from "@/lib/seo";
import type { Post } from "@/types/notion";

// 記事ページの構造化データ（Article・Event）を組み立てる

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})?)?$/;

// performer（出演者・登壇者）は出さない。Notion に出演者の項目がなく、主催者は出演者とは限らないため
// （主催者を出演者として補うと、事実と違う構造化データになる）

function isValidIsoDate(value: string | null | undefined): value is string {
  if (!value) return false;

  const match = ISO_DATE_PATTERN.exec(value);
  if (!match || Number.isNaN(Date.parse(value))) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));

  return date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day;
}

function getOfferPrice(fee: string) {
  if (isFree(fee)) return { price: "0", priceCurrency: "JPY" };

  const normalizedFee = fee.trim().replace(/[\s,￥¥]/g, "").replace(/円$/, "");
  if (!/^\d+(?:\.\d+)?$/.test(normalizedFee)) return {};

  const price = Number(normalizedFee);
  return Number.isFinite(price) && price >= 0 ? { price, priceCurrency: "JPY" } : {};
}

/** 記事の Article と、開催日と場所が分かる活動だけの Event（なければ null） */
export function postJsonLd(post: Post, isClosed: boolean) {
  const postUrl = `${BASE_URL}/posts/${post.slug}`;
  const applyUrl = post.applyUrl.trim();
  // 構造化データに載せる画像（16:9）
  const imageUrl = isCloudinaryUrl(post.imageUrl)
    ? cloudinaryImage(post.imageUrl, "wide", IMAGE_WIDTH.large)
    : `${BASE_URL}/ogp.png`;

  const articleJsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.summary,
    image: imageUrl,
    datePublished: post.publishedAt,
    dateModified: post.updatedAt,
    // 記事を書いたのは BEE log。主催者は Event の organizer で表す
    author: { "@type": "Organization", "@id": ORGANIZATION_ID, name: "BEE log", url: BASE_URL },
    publisher: { "@type": "Organization", "@id": ORGANIZATION_ID, name: "BEE log", url: BASE_URL, logo: { "@type": "ImageObject", url: `${BASE_URL}/ogp.png` } },
    url: postUrl,
    mainEntityOfPage: postUrl,
  };

  const eventLocation = getEventLocation(post, applyUrl, postUrl);
  const organizerName = post.organizer.trim();
  // 主催者URL専用プロパティは無いため、応募URL → 記事URL の順でフォールバックする。
  const organizerUrl = applyUrl || postUrl;
  const organizer = organizerName
    ? { "@type": "Organization", name: organizerName, url: organizerUrl }
    : undefined;
  // 応募開始日プロパティは無いため validFrom は公開日で代用する。
  const offerValidFrom = isValidIsoDate(post.publishedAt) ? post.publishedAt : undefined;
  // 締切を過ぎていれば OutOfStock、それ以外（締切前・締切なし）は InStock。
  const offerAvailability = isClosed
    ? "https://schema.org/OutOfStock"
    : "https://schema.org/InStock";
  // Offer は price が必須（無料=0 または数値）。参加費が数値化できない場合は
  // offers 自体を出さず、「price 欠落」の警告を避ける。
  const offerPrice = getOfferPrice(post.fee);
  const hasOfferPrice = "price" in offerPrice;
  const eventJsonLd = isValidIsoDate(post.eventStartDate) && eventLocation
    ? {
        "@context": "https://schema.org",
        "@type": "Event",
        name: post.title,
        startDate: post.eventStartDate,
        ...(isValidIsoDate(post.eventEndDate) ? { endDate: post.eventEndDate } : {}),
        eventStatus: "https://schema.org/EventScheduled",
        location: eventLocation.location,
        eventAttendanceMode: eventLocation.eventAttendanceMode,
        ...(organizer ? { organizer } : {}),
        ...(applyUrl && hasOfferPrice
          ? {
              offers: {
                "@type": "Offer",
                url: applyUrl,
                availability: offerAvailability,
                ...(offerValidFrom ? { validFrom: offerValidFrom } : {}),
                ...(isValidIsoDate(post.deadline) ? { validThrough: post.deadline } : {}),
                ...offerPrice,
              },
            }
          : {}),
        image: imageUrl,
        description: post.summary,
        url: postUrl,
      }
    : null;

  return { article: articleJsonLd, event: eventJsonLd };
}
