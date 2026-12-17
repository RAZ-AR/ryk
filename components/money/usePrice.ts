"use client";

import { createContext, useContext } from "react";
import { useLocale, useTranslations } from "next-intl";
import { formatNumber } from "@/lib/i18n/locale";
import { asCurrency, convert, roundNice, type Currency } from "@/lib/money";

/*
 * Цены в валюте человека (ADR-020). Одна функция на все экраны: раньше
 * её копия жила в пяти компонентах и знала только динары.
 *
 *  - своя валюта: «2 200 дин»;
 *  - чужая: «≈ 8 100 драм» — пересчёт приблизительный, это и пишем;
 *  - с `original` (событие с настоящим ценником): «2 200 дин · ≈ 8 100 драм».
 */

const DisplayCurrency = createContext<Currency>("RSD");
export const CurrencyProvider = DisplayCurrency.Provider;

export function useDisplayCurrency(): Currency {
  return useContext(DisplayCurrency);
}

export function useMoney() {
  const display = useContext(DisplayCurrency);
  const t = useTranslations("money");
  const locale = useLocale();

  /** Сумма с подписью валюты; незнакомую валюту пишем её кодом. */
  const amount = (n: number, currency: string) =>
    `${formatNumber(n, locale)} ${asCurrency(currency) ? t(currency) : currency}`;

  const price = (value: number | null | undefined, currency: string, original = false) => {
    if (value == null) return "";
    if (value === 0) return t("free");
    if (!asCurrency(currency) || currency === display) return amount(value, currency);
    const local = `≈ ${amount(roundNice(convert(value, currency, display)), display)}`;
    return original ? `${amount(value, currency)} · ${local}` : local;
  };

  return { price, amount, display };
}
