import { Container, Loader, Paper, Stack, Text } from "@mantine/core";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router";

import { type AwayGroupName, type AwayPlant, useAway } from "../../api/away";
import { useMe } from "../../api/accounts";
import { LoadError } from "../../components/LoadError";
import { PageHeader } from "../../components/PageHeader";
import { AwayDaysForm } from "./AwayDaysForm";
import { awayDays, awayDaysProblem } from "./awayDays";
import { AwayGroup } from "./AwayGroup";
import { AwaySitter } from "./AwaySitter";
import { AwayTips } from "./AwayTips";

// Most urgent first.
const GROUPS: AwayGroupName[] = ["needs_someone", "water_before", "fine", "unknown"];

/**
 * Going away: for the days away, which plants will be fine, which to water well before
 * leaving, and which need someone. The days are in the address, so it can be shared, and
 * nothing is stored. Admins can make a plant sitter link for those days.
 */
export function GoingAwayPage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const { from, to } = awayDays(params);
  const valid = awayDaysProblem(from, to) === null;
  const away = useAway(from, to, valid);
  const isAdmin = useMe().data?.role === "admin";
  const plants = away.data?.plants ?? [];
  const inGroup = (group: AwayGroupName): AwayPlant[] =>
    plants.filter((item) => item.group === group);
  const needSomeone = inGroup("needs_someone").length > 0;
  // Once offered, it stays while the days change: a link just made is shown only this once.
  const [offered, setOffered] = useState(false);
  if (needSomeone && !offered) setOffered(true);

  return (
    <Container size="reading" px={0}>
      <Stack gap="lg">
        <PageHeader
          title={t("away.title")}
          subtitle={t("away.intro")}
          back={{ to: "/", label: t("today.title") }}
        />
        <Paper withBorder radius="lg" p="lg">
          <AwayDaysForm
            from={from}
            to={to}
            onChange={(first, last) => {
              setParams({ from: first, to: last }, { replace: true, preventScrollReset: true });
            }}
          />
        </Paper>
        {valid && <LoadError query={away} />}
        {valid && away.isPending && (
          <Loader role="status" aria-label={t("common.loading")} mx="auto" />
        )}
        {valid && away.data && (
          <>
            {plants.length === 0 && <Text c="dimmed">{t("away.noPlants")}</Text>}
            {plants.length > 0 && (
              <Text size="sm" c="dimmed">
                {t("away.estimated")}
              </Text>
            )}
            {GROUPS.map((group) => {
              const items = inGroup(group);
              return (
                items.length > 0 && (
                  <AwayGroup
                    key={group}
                    group={group}
                    plants={items}
                    lastDayHome={away.data.last_day_home}
                    backOn={away.data.back_on}
                  />
                )
              );
            })}
          </>
        )}
        {isAdmin && offered && <AwaySitter from={from} to={to} />}
        {valid && plants.length > 0 && (
          <AwayTips waterFirst={needSomeone || inGroup("water_before").length > 0} />
        )}
      </Stack>
    </Container>
  );
}
