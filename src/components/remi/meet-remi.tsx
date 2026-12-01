import { Icon, type IconName } from "@/components/ui";
import { t } from "@/messages/en";
import { RemiMark } from "./remi-mark";

const CAN: { icon: IconName; key: "remi.meet.can1" | "remi.meet.can2" | "remi.meet.can3" }[] = [
  { icon: "out", key: "remi.meet.can1" },
  { icon: "search", key: "remi.meet.can2" },
  { icon: "activity", key: "remi.meet.can3" },
];

/** The empty conversation: what Remi is, what it can do, and that nothing is paid without the PIN. */
export function MeetRemi() {
  return (
    <section className="remi-meet" aria-labelledby="remi-meet-title">
      <RemiMark size="lg" />
      <h2 className="remi-meet__title" id="remi-meet-title">{t("remi.meet.title")}</h2>
      <p className="remi-meet__lead">{t("remi.meet.lead")}</p>
      <ul className="remi-meet__list">
        {CAN.map((item) => (
          <li key={item.key}><span className="remi-meet__icon" aria-hidden="true"><Icon name={item.icon} size={18} /></span>{t(item.key)}</li>
        ))}
      </ul>
      <p className="remi-meet__confirm"><Icon name="check" size={18} />{t("remi.meet.confirm")}</p>
    </section>
  );
}
