import { headers } from "next/headers";
import { getLocale } from "next-intl/server";
import { AppShell } from "@/components/AppShell";
import { currentCity, displayCurrency } from "@/lib/money";
import { OnboardingFlow } from "@/components/onboarding/OnboardingFlow";
import { TelegramBootstrap } from "@/components/TelegramBootstrap";
import { getCurrentUser } from "@/lib/auth/currentUser";
import { cityFromIpHeaders } from "@/lib/geo/ipCity";
import { getDiscoverDeck } from "@/lib/engine/discover";
import { getMemories } from "@/lib/engine/memories";
import { notificationsEnabled } from "@/lib/engine/nudgeDelivery";
import { localizeCity } from "@/lib/i18n/city";
import { localizeExperience } from "@/lib/i18n/experience";
import { isPhotoStorageConfigured } from "@/lib/storage/memoryPhotos";
import { parseJoyTraits } from "@/lib/engine/joyTraits";
import { getToday } from "@/lib/engine/today";
import { getUpcoming } from "@/lib/engine/upcoming";
import { getWeeklyView, weekStartUTC } from "@/lib/engine/weekly";
import { getYear } from "@/lib/engine/year";
import { prisma } from "@/lib/prisma";

/*
 * Точка входа Mini App:
 *   нет сессии          → вход через Telegram initData (или dev локально)
 *   онбординг не пройден → Flow A
 *   готово              → каркас приложения с данными
 */
export default async function Home() {
  const user = await getCurrentUser();
  if (!user) return <TelegramBootstrap />;
  if (user.onboardingState !== "DONE") {
    // Имя — подсказка для «Как к тебе обращаться?»: чаще всего имя из
    // Telegram подходит, и печатать его заново заставлять незачем.
    // Город по IP — только подсказка на шаге «Где ты?»: отмечен, но не сохранён.
    const detected = user.city ? null : cityFromIpHeaders(await headers());
    return (
      <OnboardingFlow
        initialCity={user.city}
        detectedCity={detected?.names.ru ?? null}
        initialName={user.name}
      />
    );
  }

  /*
   * Язык берём у next-intl, а не из user.locale: cookie — единственный
   * источник правды в пределах запроса, и именно она переключается сразу
   * после сохранения профиля. Читать поле из БД значило бы показать
   * карточки на старом языке ровно до следующей перезагрузки.
   */
  const locale = await getLocale();

  const [wishes, weekly, memories, profile, preferences, invites, deck, upcoming, year, today] =
    await Promise.all([
      prisma.wish.findMany({
        where: { userId: user.id, status: { not: "HIDDEN" } },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          text: true,
          category: true,
          budget: true,
          currency: true,
          city: true,
          status: true,
          /*
           * Стало ли желание историей этой недели. Нужно списку, чтобы
           * показать назначенный день и увести «Сделано» в чек-ин, а не
           * заводить второй путь к тому же итогу.
           */
          weeklyStories: {
            where: { weekStart: weekStartUTC() },
            select: { plannedFor: true },
            take: 1,
          },
        },
      }),
      getWeeklyView(user.id, locale),
      getMemories(user.id, locale),
      prisma.user.findUniqueOrThrow({
        where: { id: user.id },
        select: {
          city: true,
          currency: true,
          awayCity: true,
          awayUntil: true,
          radiusKm: true,
          budgetMax: true,
          socialMode: true,
          locale: true,
          noveltyRatio: true,
          notificationPreferences: true,
          joyTraits: true,
          firstName: true,
          displayName: true,
        },
      }),
      prisma.preference.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        select: { id: true, category: true, entity: true, sentiment: true },
      }),
      // Только те, что уже закреплены за мной и ждут ответа — по ним горит значок.
      prisma.invite.findMany({
        where: { recipientId: user.id, status: "PENDING" },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          role: true,
          inviterName: true,
          inviterUsername: true,
          weeklyStory: {
            select: {
              plannedFor: true,
              experience: { select: { title: true, location: true, translations: true } },
            },
          },
        },
      }),
      getDiscoverDeck(user.id, locale),
      getUpcoming(user.id, locale),
      getYear(user.id),
      // Город — из сессии, а не из profile: profile грузится в этом же
      // Promise.all, и ждать его значило бы выстроить запросы в очередь.
      // Это одно и то же поле users.city. getToday не бросает — лист
      // украшение и не роняет главную.
      getToday({
        id: user.id,
        city: user.here,
        locale,
        joyTraits: user.joyTraits,
        name: user.name,
      }),
    ]);

  /*
   * Плоский вид для списка: связь на историю недели интересна ему одним
   * фактом — назначено или нет, и на какой день.
   */
  const wishViews = wishes.map(({ weeklyStories, ...w }) => ({
    ...w,
    isWeekStory: weeklyStories.length > 0,
    plannedFor: weeklyStories[0]?.plannedFor?.toISOString().slice(0, 10) ?? null,
  }));

  const inviteViews = invites
    .filter((i) => i.weeklyStory.experience !== null)
    .map((i) => {
      // Приглашение читает получатель — значит и язык его, а не позвавшего.
      const text = localizeExperience(i.weeklyStory.experience!, locale);
      return {
        id: i.id,
        role: i.role,
        inviterName: i.inviterName,
        inviterUsername: i.inviterUsername,
        storyTitle: text.title,
        plannedFor: i.weeklyStory.plannedFor
          ? i.weeklyStory.plannedFor.toISOString().slice(0, 10)
          : null,
        location: text.location,
      };
    });

  const here = currentCity(profile);
  return (
    <AppShell
      wishes={wishViews}
      weekly={weekly}
      memories={memories}
      // Json из БД разворачиваем здесь: экрану профиля нужен простой флаг,
      // а не форма хранения настроек.
      profile={{
        ...profile,
        // Истёкшая «неделя в другом городе» — это снова дома.
        awayCity: here !== profile.city ? here : null,
        nudges: notificationsEnabled(profile.notificationPreferences),
        joyTraits: parseJoyTraits(profile.joyTraits),
      }}
      preferences={preferences}
      invites={inviteViews}
      deck={deck}
      upcoming={upcoming}
      today={today}
      year={year}
      canAttachPhoto={isPhotoStorageConfigured()}
      locale={locale}
      city={localizeCity(here, locale)}
      currency={displayCurrency(profile)}
    />
  );
}
