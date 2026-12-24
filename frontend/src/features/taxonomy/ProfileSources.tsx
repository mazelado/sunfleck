import { Anchor, Badge, Collapse, Group, Paper, Stack, Text, Title } from "@mantine/core";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";

import type { CareProfile } from "../../api/taxonomy";

// "How to grow tulips. Royal Horticultural Society. https://…, accessed 2026-11-20"
const WITH_ADDRESS = /^(.+?)\s+(https?:\/\/\S+?)(,?\s+accessed .+)?$/;

/** Whether a care profile was checked, and against which sources (folded: they're long). */
export function ProfileSources({ profile }: { profile: CareProfile }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const listId = useId();
  const draft = profile.status === "draft";
  return (
    <Paper withBorder radius="lg" p="lg">
      <Stack gap="xs" align="flex-start">
        <Group gap="xs">
          <Title order={2} fz="h5">
            {t("guide.sources")}
          </Title>
          <Badge variant="light" color={draft ? "yellow" : "leaf"}>
            {draft ? t("guide.draft") : t("guide.reviewed")}
          </Badge>
        </Group>
        {draft && (
          <Text size="sm" c="dimmed">
            {t("guide.draftHelp")}
          </Text>
        )}
        <Anchor
          component="button"
          type="button"
          size="sm"
          className="sunfleck-text-button"
          aria-expanded={open}
          aria-controls={listId}
          onClick={() => {
            setOpen((was) => !was);
          }}
        >
          {t("guide.showSources", { count: profile.sources.length })}
        </Anchor>
        <Collapse expanded={open} id={listId}>
          <Stack component="ul" role="list" gap="xs" m={0} p={0} style={{ listStyle: "none" }}>
            {profile.sources.map((source) => {
              const [, name, address] = WITH_ADDRESS.exec(source) ?? [];
              return (
                <Text key={source} component="li" size="sm">
                  {address ? (
                    <Anchor href={address} target="_blank" rel="noreferrer" inherit>
                      {name}
                    </Anchor>
                  ) : (
                    source
                  )}
                </Text>
              );
            })}
          </Stack>
        </Collapse>
      </Stack>
    </Paper>
  );
}
