import type { Metadata } from "next";
import { JetBrains_Mono, Onest, Playfair_Display } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { TelegramChrome } from "@/components/TelegramChrome";
import "./globals.css";

/*
 * Гарнитуры v4 «Live» (ryk_docs/17-design-system.md, ADR-018). Все с кириллицей.
 * У Playfair грузим только жирный курсив: в интерфейсе он нужен лишь заголовкам.
 */
const text = Onest({ variable: "--font-text", subsets: ["latin", "cyrillic"], display: "swap" });

const display = Playfair_Display({
  variable: "--font-display",
  subsets: ["latin", "cyrillic"],
  weight: ["800", "900"],
  style: ["italic"],
  display: "swap",
});

const mono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin", "cyrillic"],
  display: "swap",
});

/*
 * Заголовок и описание — тоже интерфейс: их видно во вкладке браузера и
 * в превью ссылки, которой человек делится. Поэтому не константа, а
 * generateMetadata: она выполняется в контексте запроса и знает язык.
 */
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("title"), description: t("description") };
}

const fontVariables = [text.variable, display.variable, mono.variable].join(" ");

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getLocale();
  return (
    // Telegram web-app.js дописывает --tg-viewport-* на <html> до гидрации —
    // это ожидаемо, гасим предупреждение о несовпадении именно для <html>.
    <html lang={locale} className={fontVariables} suppressHydrationWarning>
      <body>
        {/*
         * SDK Telegram Mini App: даёт window.Telegram.WebApp (initData и т.п.).
         * Не `next/script`: тот рендерит настоящий <script> в дерево React, и React 19
         * ругается «Encountered a script tag while rendering React component», когда
         * этот узел приходится создавать на клиенте, а не гидрировать.
         * `<script async src>` React 19 считает hoistable-ресурсом: поднимает в <head>
         * серверной разметки (браузер находит его preload-сканером ещё раньше, чем
         * рантайм next/script успевал создать тег) и ведёт мимо реконсиляции.
         * Async-загрузка не гарантирует готовность к моменту эффекта — ожидание SDK
         * живёт в components/TelegramBootstrap.tsx.
         */}
        <script async src="https://telegram.org/js/telegram-web-app.js" />
        <TelegramChrome />
        <NextIntlClientProvider>{children}</NextIntlClientProvider>
      </body>
    </html>
  );
}
