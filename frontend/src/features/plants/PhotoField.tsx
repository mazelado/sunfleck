import {
  Box,
  CloseButton,
  FileButton,
  Image,
  Input,
  Stack,
  Text,
  UnstyledButton,
} from "@mantine/core";
import { IconCamera } from "@tabler/icons-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

interface PhotoFieldProps {
  label: string;
  description?: string;
  value: File | null;
  onChange: (file: File | null) => void;
  error?: React.ReactNode;
}

/**
 * Choosing a photo: a dashed tile with a camera and "Add a photo", which shows the photo once
 * one is chosen, with a button to take it away again.
 */
export function PhotoField({ label, description, value, onChange, error }: PhotoFieldProps) {
  const { t } = useTranslation();
  // Clears the browser's own memory of the file: without it, choosing the same photo again after
  // taking it away does nothing.
  const forget = useRef<() => void>(null);
  const field = useRef<HTMLDivElement>(null);
  const [unreadable, setUnreadable] = useState<string | null>(null);
  // An address the browser can show the chosen photo from, given back when it changes.
  const preview = useMemo(
    () => (value && typeof URL.createObjectURL === "function" ? URL.createObjectURL(value) : null),
    [value],
  );
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );

  return (
    <Input.Wrapper label={label} description={description} error={error}>
      <Stack gap={4} mt={4} ref={field}>
        <FileButton onChange={onChange} accept="image/*" resetRef={forget}>
          {(props) =>
            value ? (
              <Box pos="relative" w="fit-content">
                <UnstyledButton
                  {...props}
                  aria-label={t("plants.changePhoto", { name: value.name })}
                >
                  {preview && preview !== unreadable ? (
                    <Image
                      src={preview}
                      alt=""
                      h={112}
                      w={150}
                      radius="md"
                      fit="cover"
                      onError={() => {
                        setUnreadable(preview);
                      }}
                    />
                  ) : (
                    <Text size="sm" py="sm" pr={48}>
                      {value.name}
                    </Text>
                  )}
                </UnstyledButton>
                <CloseButton
                  pos="absolute"
                  top={4}
                  right={4}
                  variant="filled"
                  color="dark"
                  radius="xl"
                  aria-label={t("plants.removePhoto")}
                  onClick={() => {
                    onChange(null);
                    forget.current?.();
                    // This button is gone then: on to the tile that takes its place.
                    window.setTimeout(() => field.current?.querySelector("button")?.focus());
                  }}
                />
              </Box>
            ) : (
              <UnstyledButton {...props} className="sunfleck-photo-tile">
                <IconCamera size={24} aria-hidden />
                <Text inherit fw={600}>
                  {t("plants.addPhotoTile")}
                </Text>
              </UnstyledButton>
            )
          }
        </FileButton>
      </Stack>
    </Input.Wrapper>
  );
}
