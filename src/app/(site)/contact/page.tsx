import type { Metadata } from "next";
import Navbar from "@/app/components/Navbar";
import Footer from "@/app/components/Footer";
import ContactForm from "./ContactForm";

export const metadata: Metadata = {
  title: "お問い合わせ",
  description: "BEE logへの掲載依頼、情報の誤りの報告、取材や提携の相談を受け付けるフォームです。",
  alternates: {
    canonical: "/contact",
  },
};

export default function ContactPage() {
  return (
    <div className="min-h-screen bg-[#FFFFF0]">
      <Navbar />
      <main className="px-[5vw] md:px-16 py-10 md:py-16">
        <div className="max-w-3xl mx-auto">
          <h1 className="text-[#092040] text-2xl md:text-4xl font-black mb-4">お問い合わせ</h1>
          <p className="text-[#092040] text-sm md:text-base leading-relaxed mb-10">
            お気軽にご連絡ください
          </p>
          <ContactForm />
        </div>
      </main>
      <Footer />
    </div>
  );
}
