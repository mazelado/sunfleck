import type { TFunction } from "i18next";

import type { Usage } from "../../api/schedules";
import { formatNumber, type UnitSystem, waterFromMl } from "../../lib/units";

/** Water given in all, in ml: measured, estimated, and waterings with no amount. */
export function waterTotals(usage: Usage) {
  return usage.water.reduce(
    (sum, month) => ({
      measured: sum.measured + month.measured_ml,
      estimated: sum.estimated + month.estimated_ml,
      without: sum.without + month.without_amount,
    }),
    { measured: 0, estimated: 0, without: 0 },
  );
}

/** An amount of water in the person's units: "140 L", "3.5 gallons". */
export function waterText(ml: number, units: UnitSystem, t: TFunction, locale: string): string {
  const volume = waterFromMl(ml, units);
  return t(`amounts.${volume.unit}`, {
    value: formatNumber(volume.value, locale),
    count: volume.value,
  });
}

/**
 * What was used in words: the water, "about" when part of it is estimated, and each
 * fertilizer, in its dose unit or, for one that isn't mixed, in feeds.
 */
export function describeUsage(
  usage: Usage,
  t: TFunction,
  units: UnitSystem,
  locale: string,
): string[] {
  const lines: string[] = [];
  const water = waterTotals(usage);
  const total = water.measured + water.estimated;
  if (total > 0) {
    const amount = waterText(total, units, t, locale);
    if (water.estimated === 0) {
      lines.push(t("report.usage.water", { amount }));
    } else if (water.measured > 0) {
      const measured = waterText(water.measured, units, t, locale);
      lines.push(t("report.usage.waterAbout", { amount, measured }));
    } else {
      lines.push(t("report.usage.waterEstimated", { amount }));
    }
  }
  if (water.without > 0) {
    lines.push(t("report.usage.withoutAmount", { count: water.without }));
  }
  for (const use of usage.fertilizers) {
    const feeds = use.months.reduce((sum, month) => sum + month.feeds, 0);
    const measured = use.months.reduce((sum, month) => sum + month.measured, 0);
    const estimated = use.months.reduce((sum, month) => sum + month.estimated, 0);
    const dose = (value: number) =>
      t(`fertilizers.doseAmounts.${use.unit === "g" ? "g" : "ml"}`, {
        value: formatNumber(value, locale),
        count: value,
      });
    if (!use.unit || measured + estimated === 0) {
      lines.push(t("report.usage.feeds", { name: use.name, count: feeds }));
    } else if (estimated === 0) {
      lines.push(t("report.usage.fertilizer", { name: use.name, amount: dose(measured) }));
    } else if (measured > 0) {
      lines.push(
        t("report.usage.fertilizerAbout", {
          name: use.name,
          amount: dose(measured + estimated),
          measured: dose(measured),
        }),
      );
    } else {
      lines.push(
        t("report.usage.fertilizerEstimated", { name: use.name, amount: dose(estimated) }),
      );
    }
  }
  return lines;
}
