import { useState } from "react";
import {
  Box,
  Container,
  Grid,
  NavLink,
  Paper,
  Select,
  Stack,
  Text,
  Title,
} from "@mantine/core";
import { UsersPanel } from "./../configuration/UsersPanel";
import { ChangePasswordForm } from "./ChangePasswordForm";
import { useRoles } from "../../hooks/useRoles";
import { ServicesPanel } from "./ServicesPanel";
import { LocationsPage } from "../locations/LocationsPage";
import { PlansPage } from "../plans/PlansPage";

type SettingsSection =
  | "services"
  | "plans"
  | "locations"
  | "users"
  | "password";

export function SettingsPage() {
  const { can, isAdmin } = useRoles();
  const canManageUsers = can("settings.users");
  const [selectedSection, setSelectedSection] = useState<SettingsSection>(
    canManageUsers ? "users" : "password",
  );
  const sections: {
    value: SettingsSection;
    label: string;
    visible: boolean;
  }[] = [
    { value: "services", label: "Servicios y tarifas", visible: isAdmin },
    {
      value: "plans",
      label: "Planes y paquetes",
      visible: can("settings.plans"),
    },
    {
      value: "locations",
      label: "Sedes y salas",
      visible: can("locations.manage"),
    },
    { value: "users", label: "Usuarios", visible: canManageUsers },
    {
      value: "password",
      label: "Seguridad",
      visible: can("settings.changePassword"),
    },
  ];
  const visibleSections = sections.filter((section) => section.visible);
  const activeSection =
    visibleSections.find((section) => section.value === selectedSection) ??
    visibleSections[0];

  return (
    <Container size="xl" py="xl">
      <Stack gap="lg">
        <div>
          <Title order={1}>Configuración</Title>
          <Text c="dimmed" size="sm">
            Configura las opciones de tu cuenta y la información de tu clínica.
          </Text>
        </div>
        <Paper shadow="sm" p="lg" radius="md">
          <Grid gap="xl">
            <Grid.Col span={{ base: 12, sm: "content" }}>
              <Box
                component="nav"
                aria-label="Secciones de configuración"
                visibleFrom="sm"
                w={220}
              >
                <Stack gap="xs">
                  {visibleSections.map((section) => (
                    <NavLink
                      key={section.value}
                      component="button"
                      type="button"
                      label={section.label}
                      active={activeSection?.value === section.value}
                      aria-current={
                        activeSection?.value === section.value
                          ? "page"
                          : undefined
                      }
                      onClick={() => setSelectedSection(section.value)}
                      style={{ borderRadius: "var(--mantine-radius-md)" }}
                    />
                  ))}
                </Stack>
              </Box>
              <Select
                hiddenFrom="sm"
                label="Sección de configuración"
                data={visibleSections.map(({ value, label }) => ({
                  value,
                  label,
                }))}
                value={activeSection?.value ?? null}
                allowDeselect={false}
                onChange={(value) => {
                  const section = visibleSections.find(
                    (item) => item.value === value,
                  );
                  if (section) setSelectedSection(section.value);
                }}
              />
            </Grid.Col>
            <Grid.Col span={{ base: 12, sm: "auto" }} style={{ minWidth: 0 }}>
              {activeSection?.value === "services" && <ServicesPanel />}
              {activeSection?.value === "plans" && <PlansPage />}
              {activeSection?.value === "locations" && <LocationsPage />}
              {activeSection?.value === "users" && <UsersPanel />}
              {activeSection?.value === "password" && <ChangePasswordForm />}
            </Grid.Col>
          </Grid>
        </Paper>
      </Stack>
    </Container>
  );
}
