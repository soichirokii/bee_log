import { FORMAT_ONLINE, FORMAT_HYBRID } from "@/constants/categories";
import { extractVenue } from "@/lib/schedule";

const ONLINE_PATTERN = /オンライン|online|virtual/i;

type EventLocationInput = { format: string; region: string; period: string };

// Event の構造化データに入れる開催場所と開催のしかた。
// 開催のしかたは「形式」で決める。形式が空の古い記事だけ、地域の文字（オンライン など）で判定する。
// 会場は活動期間の「＠会場名」だけから取る。地域は参加できる人の範囲（全国・海外など）で会場ではないため、
// 会場がわからないときに地域を Place として出さない。
// 「＠オンライン」のように会場欄にオンラインと書かれたものも、実在の場所ではないので Place にしない。
export function getEventLocation(post: EventLocationInput, applyUrl: string, postUrl: string) {
  const region = post.region.trim();
  const venue = extractVenue(post.period);
  const place = venue && !ONLINE_PATTERN.test(venue) ? { "@type": "Place", name: venue, address: venue } : null;
  const virtual = { "@type": "VirtualLocation", url: applyUrl || postUrl };
  const isOnline = post.format === FORMAT_ONLINE || (!post.format && ONLINE_PATTERN.test(region));

  if (isOnline) {
    return { location: virtual, eventAttendanceMode: "https://schema.org/OnlineEventAttendanceMode" };
  }
  if (post.format === FORMAT_HYBRID) {
    return {
      location: place ? [place, virtual] : virtual,
      eventAttendanceMode: "https://schema.org/MixedEventAttendanceMode",
    };
  }
  // 対面で会場がわからないときは、場所をでっち上げず Event 自体を出さない（Article は残る）
  return place ? { location: place, eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode" } : null;
}
