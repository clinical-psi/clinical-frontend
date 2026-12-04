import { useId, useState, type ReactNode } from "react";
import { Box, Grid, NavLink, Select, Stack, Tabs, VisuallyHidden } from "@mantine/core";

type SectionOption = {
  value: string;
  label: string;
  disabled?: boolean;
};

type SectionNavigationProps = {
  label: string;
  defaultValue: string;
  sections: SectionOption[];
  compact?: boolean;
  children: ReactNode;
};

export function SectionNavigation({
  label,
  defaultValue,
  sections,
  compact = false,
  children,
}: SectionNavigationProps) {
  const [selected, setSelected] = useState(defaultValue);
  const id = useId();
  const active = sections.find((section) => section.value === selected && !section.disabled)
    ?? sections.find((section) => !section.disabled);

  function selectSection(value: string | null) {
    const section = sections.find((item) => item.value === value && !item.disabled);
    if (section) setSelected(section.value);
  }

  return (
    <Tabs id={id} value={active?.value ?? null} keepMounted={false}>
      {sections.map((section) => (
        <VisuallyHidden key={section.value} id={`${id}-tab-${section.value}`}>
          {section.label}
        </VisuallyHidden>
      ))}
      <Grid gap="xl">
        <Grid.Col span={{ base: 12, sm: compact ? 12 : "content" }}>
          {!compact && (
            <Box component="nav" aria-label={label} visibleFrom="sm" w={220}>
              <Stack gap="xs">
                {sections.map((section) => (
                  <NavLink
                    key={section.value}
                    component="button"
                    type="button"
                    label={section.label}
                    disabled={section.disabled}
                    active={active?.value === section.value}
                    aria-current={active?.value === section.value ? "page" : undefined}
                    aria-controls={`${id}-panel-${section.value}`}
                    onClick={() => selectSection(section.value)}
                    style={{ borderRadius: "var(--mantine-radius-md)" }}
                  />
                ))}
              </Stack>
            </Box>
          )}
          <Select
            hiddenFrom={compact ? undefined : "sm"}
            label={label}
            data={sections}
            value={active?.value ?? null}
            allowDeselect={false}
            aria-controls={active ? `${id}-panel-${active.value}` : undefined}
            onChange={selectSection}
            maw={compact ? 360 : undefined}
          />
        </Grid.Col>
        <Grid.Col span={{ base: 12, sm: compact ? 12 : "auto" }} style={{ minWidth: 0 }}>
          {children}
        </Grid.Col>
      </Grid>
    </Tabs>
  );
}
