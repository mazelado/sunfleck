import { todayIso } from "../../lib/dates";
import { Button, Group, Paper, Stack, Text, TextInput } from "@mantine/core";
import { isNotEmpty } from "@mantine/form";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { type SitterLink, useCreateSitterLink, useSitterLinks } from "../../api/sitters";
import { CopyableLink } from "../../components/CopyableLink";
import { ErrorAlert } from "../../components/ErrorAlert";
import { QrCode } from "../../components/QrCode";
import { formatDate } from "../plants/dates";
import { addDays } from "../today/grouping";
import { useForm } from "../../lib/useForm";

// As the server allows: up to 60 days, first and last included.
const MAX_DAYS = 60;

interface Values {
  sitterName: string;
  startsOn: string;
  endsOn: string;
}

interface SitterLinkFormProps {
  /** The days, when the page has asked for them; otherwise the form does. */
  days?: { from: string; to: string };
}

/**
 * Make a link for a plant sitter: their name and the days it works (a week from today to
 * start with). The new link is shown once, to copy or scan, since it can't be shown again.
 */
export function SitterLinkForm({ days }: SitterLinkFormProps = {}) {
  const { t, i18n } = useTranslation();
  const create = useCreateSitterLink();
  const [made, setMade] = useState<(SitterLink & { url: string }) | null>(null);
  // Not once it's ended: it no longer works. Only a list loaded since it was made can tell.
  const links = useSitterLinks();
  const works =
    !links.data ||
    (create.isSuccess && links.dataUpdatedAt <= create.submittedAt) ||
    links.data.items.some((link) => link.id === made?.id && link.status !== "ended");
  // It's shown only this once: to it, wherever the page was.
  const result = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (made) result.current?.focus();
  }, [made]);
  const today = todayIso();
  const form = useForm<Values>({
    initialValues: {
      sitterName: "",
      startsOn: today,
      endsOn: addDays(today, 6),
    },
    validate: {
      sitterName: isNotEmpty(t("sitters.nameRequired")),
      startsOn: (value) => {
        if (!value) return t("validation.required");
        return value < today ? t("away.startsInThePast") : null;
      },
      endsOn: (value, values) => {
        if (!value) return t("validation.required");
        if (!values.startsOn) return null;
        if (value < values.startsOn) return t("sitters.endsBeforeStart");
        if (value > addDays(values.startsOn, MAX_DAYS - 1)) {
          return t("sitters.tooLong", { count: MAX_DAYS });
        }
        return null;
      },
    },
  });

  const handleSubmit = form.onSubmit(async (values) => {
    try {
      setMade(
        await create.mutateAsync({
          sitter_name: values.sitterName.trim(),
          starts_on: days?.from ?? values.startsOn,
          ends_on: days?.to ?? values.endsOn,
        }),
      );
      form.reset();
    } catch {
      // The error is shown by ErrorAlert.
    }
  });

  return (
    <Stack gap="sm">
      <form onSubmit={handleSubmit} noValidate>
        <Stack gap="sm">
          <ErrorAlert error={create.error} />
          <TextInput
            label={t("sitters.name")}
            description={t("sitters.nameHelp")}
            withAsterisk
            aria-required
            maxLength={100}
            {...form.getInputProps("sitterName")}
          />
          {!days && (
            <Group align="flex-start">
              <TextInput
                type="date"
                // Side by side only where the whole date fits.
                style={{ flex: "1 1 8.5rem" }}
                label={t("sitters.startsOn")}
                min={today}
                withAsterisk
                aria-required
                {...form.getInputProps("startsOn")}
              />
              <TextInput
                type="date"
                style={{ flex: "1 1 8.5rem" }}
                label={t("sitters.endsOn")}
                min={form.getValues().startsOn}
                withAsterisk
                aria-required
                {...form.getInputProps("endsOn")}
              />
            </Group>
          )}
          <Button type="submit" loading={create.isPending} style={{ alignSelf: "flex-start" }}>
            {t("sitters.make")}
          </Button>
        </Stack>
      </form>
      {made && works && (
        <Paper
          ref={result}
          tabIndex={-1}
          withBorder
          radius="md"
          p="md"
          bg="var(--mantine-color-leaf-light)"
          role="status"
        >
          <Stack gap="xs">
            <Text fw={500}>
              {t("sitters.made", {
                name: made.sitter_name,
                from: formatDate(made.starts_on, i18n.language),
                to: formatDate(made.ends_on, i18n.language),
              })}
            </Text>
            <Text size="sm">{t("sitters.madeHelp")}</Text>
            <CopyableLink url={made.url} label={t("sitters.linkFor", { name: made.sitter_name })} />
            <QrCode
              value={made.url}
              size="10rem"
              label={t("sitters.qrFor", { name: made.sitter_name })}
            />
          </Stack>
        </Paper>
      )}
    </Stack>
  );
}
