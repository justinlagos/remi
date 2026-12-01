"use client";

import { PageHeader } from "@/components/page";
import { countryName, EntryList, LogoutButton, type Entry } from "@/components/profile/parts";
import { ShellIcon } from "@/components/profile/icons";
import { Avatar, ErrorState, Icon, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { useQuery } from "@/lib/use-query";
import { t } from "@/messages/en";

const ACCOUNT: Entry[] = [
  { href: "/profile/limits", title: t("profile.entry.limits"), meta: t("profile.entry.limitsMeta"), icon: <ShellIcon name="gauge" /> },
  { href: "/profile/payment-methods", title: t("profile.entry.methods"), meta: t("profile.entry.methodsMeta"), icon: <Icon name="card" /> },
  { href: "/profile/security", title: t("profile.entry.security"), meta: t("profile.entry.securityMeta"), icon: <ShellIcon name="shield" /> },
  { href: "/profile/preferences", title: t("profile.entry.preferences"), meta: t("profile.entry.preferencesMeta"), icon: <ShellIcon name="sliders" /> },
];
const MORE: Entry[] = [
  { href: "/notifications", title: t("profile.entry.notifications"), meta: t("profile.entry.notificationsMeta"), icon: <ShellIcon name="bell" /> },
  { href: "/help", title: t("profile.entry.help"), meta: t("profile.entry.helpMeta"), icon: <ShellIcon name="help" /> },
  { href: "/help#contact-title", title: t("profile.entry.contact"), meta: t("profile.entry.contactMeta"), icon: <ShellIcon name="mail" /> },
];

/** Who is signed in (`GET /profile`), the account's settings, help, and Log out. */
export default function ProfilePage() {
  const profile = useQuery(() => api.getProfile(), []);
  const data = profile.data;
  return (
    <div className="stack stack--lg">
      <PageHeader title={t("profile.title")} />
      <section className="section" aria-labelledby="profile-details">
        <h2 id="profile-details">{t("profile.details")}</h2>
        {profile.error ? <ErrorState error={profile.error} onRetry={profile.reload} />
          : !data ? <Skeleton height={208} label={t("profile.loading")} />
          : (
            <div className="card profile-id enter">
              <div className="profile-id__head">
                <Avatar name={data.name} size="lg" accent />
                <div className="profile-id__who">
                  <p className="profile-id__name">{data.name}</p>
                  <p className="profile-id__email"><span className="sr-only">{t("profile.email")} </span><EmailText email={data.email} /></p>
                </div>
              </div>
              <dl className="rows">
                <div className="row"><dt>{t("profile.phone")}</dt><dd className="row__value">{data.phone}</dd></div>
                <div className="row"><dt>{t("profile.country")}</dt><dd className="row__value">{countryName(data.country)}</dd></div>
              </dl>
            </div>
          )}
      </section>
      <section className="section" aria-labelledby="profile-account">
        <h2 id="profile-account">{t("profile.section.account")}</h2>
        <EntryList entries={ACCOUNT} />
      </section>
      <section className="section" aria-labelledby="profile-more">
        <h2 id="profile-more">{t("profile.section.more")}</h2>
        <EntryList entries={MORE} />
      </section>
      <LogoutButton />
    </div>
  );
}

/** An email address that, when it must wrap, breaks before the @ rather than mid-word. */
function EmailText({ email }: { email: string }) {
  const at = email.indexOf("@");
  if (at <= 0) return <>{email}</>;
  return <>{email.slice(0, at)}<wbr />{email.slice(at)}</>;
}
