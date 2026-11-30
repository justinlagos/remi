/* eslint-disable @next/next/no-img-element -- static SVG artwork from public/brand */
import { brandEn } from "@/messages/brand.en";
import { t } from "@/messages/en";
import { lockupSrc } from "./data";
import { Rhythm, SymbolCrop } from "./graphic";
import { Figure } from "./parts";

const copy = brandEn.applications;

export function Applications() {
  return (
    <ul className="bs-apps">
      <li className="bs-apps__campaign">
        <Figure caption={copy.campaign.caption}>
          <div className="bs-poster">
            <img src={lockupSrc("white")} alt={t("app.name")} width={150} height={34} />
            <p className="bs-poster__line">{copy.campaign.line}</p>
            <p className="bs-poster__sub">{copy.campaign.sub}</p>
          </div>
        </Figure>
      </li>
      <li className="bs-apps__card">
        <Figure caption={copy.card.caption}>
          <div className="bs-card">
            <img className="bs-card__logo" src={lockupSrc("reversed")} alt={t("app.name")} width={110} height={25} />
            <SymbolCrop className="bs-card__symbol" crop={{ id: "midnight", symbol: "lilac", scale: 1.4, x: 0.3, y: -0.16 }} />
            <p className="bs-card__label">{copy.card.label}</p>
          </div>
        </Figure>
      </li>
      <li className="bs-apps__social">
        <Figure caption={copy.social.caption}>
          <div className="bs-social">
            <Rhythm count={4} surface="midnight" width={300} height={300} barWidth={30} gap={24} className="bs-social__rhythm" />
            <img className="bs-social__logo" src={lockupSrc("reversed")} alt={t("app.name")} width={100} height={23} />
            <p className="bs-social__line">{copy.social.line}</p>
          </div>
        </Figure>
      </li>
    </ul>
  );
}
