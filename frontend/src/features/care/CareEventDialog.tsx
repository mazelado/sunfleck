import { Button, Checkbox, Group, Select, Stack, Textarea, TextInput } from "@mantine/core";
import { isNotEmpty } from "@mantine/form";
import { notifications } from "@mantine/notifications";
import { IconPlus } from "@tabler/icons-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { type CareEvent, type Feedback, useCareTypes, useUpdateCareEvent } from "../../api/care";
import { useLogCare } from "../../api/careQueue";
import { useFertilizers } from "../../api/fertilizers";
import { useSchedules } from "../../api/schedules";
import { Dialog } from "../../components/Dialog";
import { ErrorAlert } from "../../components/ErrorAlert";
import { toLocalInput } from "../../lib/relativeTime";
import { useUnits } from "../../lib/useUnits";
import { enteredWater, waterFromMl, waterToMl, waterVolume } from "../../lib/units";
import { useApplyFieldErrors } from "../auth/serverErrors";
import { FertilizingFields, type FertilizingValue } from "../fertilizers/FertilizingFields";
import { useStartingFertilizing } from "../fertilizers/useStartingFertilizing";
import { CareTypeDialog } from "./CareTypeDialog";
import { RepotFields } from "./RepotFields";
import { suggestedLitres } from "./scheduleText";
import { SoilQuestion } from "./SoilQuestion";
import { useCareTypeName } from "./useCareTypeName";
import { useRepot } from "./useRepot";
import { WaterAmountInput, type WaterAmountValue } from "./WaterAmountInput";
import { useForm } from "../../lib/useForm";

interface CareEventDialogProps {
  plantId: number;
  /** The event to correct; leave out to log new care. */
  event?: CareEvent;
  /** New care only: the care type to start with. */
  careTypeId?: number;
  /** New care only: it was done before today, so start with yesterday. */
  earlier?: boolean;
  /** The event was just logged as done: no box for skipping it, which a double tap could tick. */
  justDone?: boolean;
  onClose: () => void;
}

interface CareFormValues {
  careTypeId: string | null;
  when: string;
  feedback: Feedback | null;
  amount: WaterAmountValue;
  fertilizing: FertilizingValue;
  skipped: boolean;
  notes: string;
}

function yesterday(): Date {
  const day = new Date();
  day.setDate(day.getDate() - 1);
  return day;
}

/**
 * Log care with a time, notes, and (for watering) how the soil was and how much water was given;
 * or correct logged care.
 */
export function CareEventDialog({
  plantId,
  event,
  careTypeId,
  earlier,
  justDone = false,
  onClose,
}: CareEventDialogProps) {
  const { t } = useTranslation();
  const careTypes = useCareTypes().data ?? [];
  const { name } = useCareTypeName();
  const applyFieldErrors = useApplyFieldErrors();
  const logCare = useLogCare(plantId);
  const updateEvent = useUpdateCareEvent();
  const save = event ? updateEvent : logCare;
  const [addingType, setAddingType] = useState(false);
  const units = useUnits();
  const schedules = useSchedules(plantId).data ?? [];
  const form = useForm<CareFormValues>({
    initialValues: {
      careTypeId: String(event?.care_type.id ?? careTypeId ?? careTypes[0]?.id ?? ""),
      when: toLocalInput(event ? new Date(event.performed_at) : earlier ? yesterday() : new Date()),
      feedback: event?.feedback ?? null,
      amount: event?.amount_ml
        ? waterFromMl(event.amount_ml, units)
        : { value: "", unit: units === "imperial" ? "cups" : "ml" },
      fertilizing: {
        fertilizerId: event?.fertilizer ? String(event.fertilizer.id) : null,
        strength: event?.strength ?? null,
      },
      skipped: event?.skipped ?? false,
      notes: event?.notes ?? "",
    },
    validate: { when: isNotEmpty(t("validation.required")) },
  });
  const values = form.getValues();
  const selectedType = careTypes.find((type) => String(type.id) === values.careTypeId);
  // Fertilizing, in a household with fertilizers: which one, and how strong.
  const fertilizers = useFertilizers().data ?? [];
  const hasFertilizers = fertilizers.length > 0;
  const isFertilizing =
    selectedType?.key === "fertilize" && selectedType.is_builtin && hasFertilizers;
  const starting = useStartingFertilizing(plantId, !event && isFertilizing);
  const startedFromLast = useRef(false);
  useEffect(() => {
    // New care starts from what was used last time, once, unless it's been chosen already.
    if (!starting || startedFromLast.current) return;
    startedFromLast.current = true;
    if (!form.isDirty("fertilizing")) {
      form.setInitialValues({ ...form.getInitialValues(), fertilizing: starting });
      form.setFieldValue("fertilizing", starting);
    }
  }, [starting, form]);
  const isWatering = selectedType?.counts_as_watering ?? false;
  // Logging a repot (not correcting one): the new pot.
  const isRepot = !event && selectedType?.key === "repot" && selectedType.is_builtin;
  const repot = useRepot(plantId, isRepot);
  const newPot = isRepot && !values.skipped;
  // Fertilizing with a fertilizer mixed in water (or one not named): how much was mixed.
  const chosenFertilizer = fertilizers.find(
    (each) => String(each.id) === values.fertilizing.fertilizerId,
  );
  const isMixing = isFertilizing && (!chosenFertilizer || chosenFertilizer.form === "liquid");
  const hasAmount = (isWatering || isMixing) && !values.skipped;
  // What the schedule for this care suggests giving; for another kind of watering (e.g. bottom
  // watering, with no schedule of its own) or for mixing a fertilizer, what the plant's
  // watering schedule suggests.
  const schedule =
    (isMixing
      ? undefined
      : schedules.find((each) => String(each.care_type.id) === values.careTypeId)) ??
    schedules.find((each) => each.care_type.key === "water");
  const litres = schedule ? suggestedLitres(schedule.factors) : null;
  const suggestion = litres === null ? null : waterVolume(litres, units);

  const handleSubmit = form.onSubmit(async (formValues) => {
    const entered = enteredWater(formValues.amount.value, formValues.amount.unit);
    const body = {
      care_type_id: Number(formValues.careTypeId),
      performed_at: new Date(formValues.when).toISOString(),
      notes: formValues.notes,
      feedback: isWatering ? formValues.feedback : null,
      amount_ml: hasAmount && entered ? waterToMl(entered) : null,
      skipped: formValues.skipped,
      // Left out when the fields aren't shown: the server keeps or fills in what it knows.
      ...(isFertilizing && {
        fertilizer_id: formValues.skipped
          ? null
          : Number(formValues.fertilizing.fertilizerId) || null,
        strength: formValues.skipped ? null : formValues.fertilizing.strength,
      }),
      ...(newPot && { pot: repot.pot() }),
    };
    try {
      if (event) {
        await updateEvent.mutateAsync({ id: event.id, body });
      } else {
        if ("kept" in (await logCare.log(body))) {
          notifications.show({ message: t("care.kept") });
        } else if (newPot) {
          await repot.afterLogged();
        }
      }
      onClose();
    } catch (error) {
      applyFieldErrors(form, error, {
        care_type_id: "careTypeId",
        performed_at: "when",
        amount_ml: "amount",
        fertilizer_id: "fertilizer",
        strength: "strength",
      });
    }
  });

  return (
    <Dialog onClose={onClose} title={event ? t("care.editCare") : t("care.logCare")}>
      <form onSubmit={handleSubmit} noValidate>
        <Stack gap="sm">
          <ErrorAlert error={save.error} />
          <Stack gap={4}>
            <Select
              label={t("care.careType")}
              allowDeselect={false}
              data={careTypes.map((type) => ({ value: String(type.id), label: name(type) }))}
              {...form.getInputProps("careTypeId")}
            />
            <Button
              variant="subtle"
              size="compact-sm"
              leftSection={<IconPlus size={14} />}
              onClick={() => {
                setAddingType(true);
              }}
              style={{ alignSelf: "flex-start" }}
            >
              {t("care.addCareType")}
            </Button>
          </Stack>
          <TextInput
            type="datetime-local"
            label={t("care.when")}
            withAsterisk
            aria-required
            max={toLocalInput(new Date())}
            {...form.getInputProps("when")}
          />
          {isWatering && (
            <SoilQuestion
              plantId={plantId}
              value={values.feedback}
              onChange={(value) => {
                form.setFieldValue("feedback", value);
              }}
            />
          )}
          {hasAmount && (
            <WaterAmountInput
              label={isMixing ? t("care.mixedAmount") : undefined}
              amount={values.amount}
              suggestion={suggestion}
              error={form.errors.amount as string | undefined}
              onChange={(amount) => {
                form.setFieldValue("amount", amount);
              }}
            />
          )}
          {isFertilizing && !values.skipped && (
            <FertilizingFields
              value={values.fertilizing}
              errors={{
                fertilizer: form.errors.fertilizer as string | undefined,
                strength: form.errors.strength as string | undefined,
              }}
              onChange={(fertilizing) => {
                form.setFieldValue("fertilizing", fertilizing);
              }}
            />
          )}
          {newPot && (
            <RepotFields
              value={repot.value}
              onChange={repot.setValue}
              units={repot.units}
              hasSoilSensor={repot.hasSoilSensor}
            />
          )}
          {!justDone && (
            <Checkbox
              label={t("care.skippedLabel")}
              description={t("care.skippedHelp")}
              {...form.getInputProps("skipped", { type: "checkbox" })}
            />
          )}
          <Textarea
            label={t("care.notes")}
            description={t("common.optional")}
            autosize
            minRows={2}
            maxLength={2000}
            {...form.getInputProps("notes")}
          />
          <Group justify="flex-end">
            <Button variant="default" onClick={onClose}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" loading={save.isPending}>
              {t("common.save")}
            </Button>
          </Group>
        </Stack>
      </form>
      {/* Outside the form above: a form can't hold another one, even in a dialog. */}
      {addingType && (
        <CareTypeDialog
          onClose={() => {
            setAddingType(false);
          }}
          onSaved={(type) => {
            form.setFieldValue("careTypeId", String(type.id));
          }}
        />
      )}
    </Dialog>
  );
}
