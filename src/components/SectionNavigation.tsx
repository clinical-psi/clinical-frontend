import { useId, useState, type ReactNode } from "react";
import { Box, Grid, NavLink, Select, Stack, Tabs, VisuallyHidden } from "@mantine/core";

type SectionItem = {
  value: string;
  label: string;
  disabled?: boolean;
};

type SectionOption = SectionItem & {
  children?: SectionItem[];
};

type SectionNavigationProps = {
  label: string;
  defaultValue: string;
  sections: SectionOption[];
  compact?: boolean;
  value?: string;
  onChange?: (value: string) => void;
  children: ReactNode;
};

export function SectionNavigation({
  label,
  defaultValue,
  sections,
  compact = false,
  value,
  onChange,
  children,
}: SectionNavigationProps) {
  const [selected, setSelected] = useState(defaultValue);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const id = useId();
  const items = sections.flatMap((section) => section.children
    ? section.children.map((child) => ({
      ...child, disabled: section.disabled || child.disabled,
    }))
    : [section]);
  const active = items.find((section) => section.value === (value ?? selected) && !section.disabled)
    ?? items.find((section) => !section.disabled);

  function selectSection(value: string | null) {
    const section = items.find((item) => item.value === value && !item.disabled);
    if (!section) return;
    setSelected(section.value);
    onChange?.(section.value);
    const parent = sections.find((item) => item.children?.some((child) => child.value === section.value));
    if (parent) setExpanded((current) => ({ ...current, [parent.value]: true }));
  }

  function renderItem(section: SectionItem) {
    return (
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
    );
  }

  return (
    <Tabs id={id} value={active?.value ?? null} keepMounted={false}>
      {items.map((section) => (
        <VisuallyHidden key={section.value} id={`${id}-tab-${section.value}`}>
          {section.label}
        </VisuallyHidden>
      ))}
      <Grid gap="xl">
        <Grid.Col span={{ base: 12, sm: compact ? 12 : "content" }}>
          {!compact && (
            <Box component="nav" aria-label={label} visibleFrom="sm" w={220}>
              <Stack gap="xs">
                {sections.map((section) => section.children ? (
                  <NavLink
                    key={section.value}
                    component="button"
                    type="button"
                    label={section.label}
                    disabled={section.disabled}
                    active={section.children.some((child) => child.value === active?.value)}
                    opened={expanded[section.value]
                      ?? section.children.some((child) => child.value === active?.value)}
                    onChange={(opened) => setExpanded((current) => ({ ...current, [section.value]: opened }))}
                    style={{ borderRadius: "var(--mantine-radius-md)" }}
                  >
                    {section.children.map((child) => renderItem({
                      ...child, disabled: section.disabled || child.disabled,
                    }))}
                  </NavLink>
                ) : renderItem(section))}
              </Stack>
            </Box>
          )}
          <Select
            hiddenFrom={compact ? undefined : "sm"}
            label={label}
            data={sections.map((section) => section.children
              ? { group: section.label, items: section.children.map((child) => ({
                ...child, disabled: section.disabled || child.disabled,
              })) }
              : section)}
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
