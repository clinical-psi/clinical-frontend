import { useState } from "react";
import {
  Container,
  Button,
  Group,
  Title,
  Text,
  Loader,
  Alert,
  Card,
  Grid,
  Table,
  Badge,
  SegmentedControl,
  Paper,
  ActionIcon,
  Avatar,
} from "@mantine/core";
import { IconSquares, IconList, IconEdit } from "@tabler/icons-react";
import { specialistService } from "../../services/specialistService";
import type { Specialist } from "../../data/http/specialistsApi";
import { SpecialistEditForm } from "./SpecialistEditForm";
import { useOnceEffect } from "../../hooks/useOnceEffect";
import { useRoles } from "../../hooks/useRoles";
import { ActivateSpecialistProfile } from "./ActivateSpecialistProfile";

export function SpecialistsPage() {
  const { roleNames } = useRoles();
  const [specialists, setSpecialists] = useState<Specialist[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingSpecialistId, setEditingSpecialistId] = useState<string | null>(
    null,
  );

  const [viewMode, setViewMode] = useState<"cards" | "list">("cards");

  useOnceEffect(() => {
    loadSpecialists();
  });

  async function loadSpecialists() {
    setLoading(true);
    setError("");
    try {
      const data = await specialistService.getAll();
      setSpecialists(data);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Error al cargar especialistas";
      setError(message);
    } finally {
      setLoading(false);
    }
  }

  // Mostrar formulario cuando está en modo creación
  if (showForm) {
    return (
      <>
        <SpecialistEditForm
          editingSpecialistId={editingSpecialistId ?? undefined}
          onCancel={() => {
            setShowForm(false);
            setEditingSpecialistId(null);
            loadSpecialists();
          }}
          onSaveSuccess={() => {
            setShowForm(false);
            setEditingSpecialistId(null);
            loadSpecialists();
          }}
        />
      </>
    );
  }

  function handleSpecialistEdit(specialist: Specialist): void {
    setEditingSpecialistId(specialist.id);
    setShowForm(true);
  }

  return (
    <Container size="lg" py="xl">
      {/* Header */}
      <Group justify="space-between" mb="lg">
        <div>
          <Title order={1}>Especialistas</Title>
          <Text c="dimmed" size="sm">
            Total: {specialists.length} especialistas
          </Text>
        </div>
        <Button
          onClick={() => {
            setEditingSpecialistId(null);
            setShowForm(true);
          }}
        >
          Nuevo Especialista
        </Button>
      </Group>
      <Paper shadow="sm" p="lg" radius="md">
        {/* Error Alert */}
        {roleNames.includes("TENANT_ADMIN") && (
          <ActivateSpecialistProfile
            onActivated={() => {
              void loadSpecialists();
            }}
          />
        )}
        {error && (
          <Alert title="Error" color="red" mb="md" onClose={() => setError("")}>
            {error}
          </Alert>
        )}

        {/* View Mode Toggle */}
        {!loading && specialists.length > 0 && (
          <Group justify="space-between" mb="md">
            <Text size="sm" fw={500}>
              Vista
            </Text>
            <SegmentedControl
              value={viewMode}
              onChange={(value) => setViewMode(value as "cards" | "list")}
              data={[
                {
                  value: "cards",
                  label: (
                    <Group gap={8}>
                      <IconSquares size={16} />
                      <span>Cards</span>
                    </Group>
                  ),
                },
                {
                  value: "list",
                  label: (
                    <Group gap={8}>
                      <IconList size={16} />
                      <span>Lista</span>
                    </Group>
                  ),
                },
              ]}
            />
          </Group>
        )}

        {/* Loading State */}
        {loading ? (
          <Group justify="center" mt="xl">
            <Loader />
          </Group>
        ) : specialists.length === 0 ? (
          <Alert title="Sin especialistas">
            No hay especialistas registrados. Haz clic en "Nuevo Especialista"
            para crear uno.
          </Alert>
        ) : viewMode === "cards" ? (
          /* Cards View */
          <Grid>
            {specialists.map((specialist) => (
              <Grid.Col key={specialist.id} span={{ base: 12, sm: 6, md: 4 }}>
                <Card shadow="sm" padding="lg" radius="md" withBorder>
                  <Card.Section withBorder inheritPadding py="md">
                    <Group justify="space-between" align="flex-start">
                      <Group gap="sm" wrap="nowrap">
                        <Avatar
                          src={specialist.photoUrl}
                          size={56}
                          radius="xl"
                          name={`${specialist.firstName} ${specialist.lastName}`}
                        />
                        <div>
                          <Title order={3}>{specialist.firstName}</Title>
                          <Text size="sm" c="dimmed">
                            {specialist.lastName}
                          </Text>
                        </div>
                      </Group>
                      <Group gap="xs" wrap="nowrap">
                        {specialist.shortName && (
                          <Badge size="sm" variant="light">
                            {specialist.shortName}
                          </Badge>
                        )}
                        <ActionIcon
                          size="sm"
                          variant="default"
                          onClick={() => handleSpecialistEdit(specialist)}
                          title="Editar especialista"
                        >
                          <IconEdit size={16} />
                        </ActionIcon>
                      </Group>
                    </Group>
                  </Card.Section>

                  <Text size="xs" c="dimmed" mb="md">
                    ID: {specialist.id}
                  </Text>
                </Card>
              </Grid.Col>
            ))}
          </Grid>
        ) : (
          /* List View */
          <Table striped highlightOnHover>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Especialista</Table.Th>
                <Table.Th>Correo</Table.Th>
                <Table.Th>Telefono/Celular</Table.Th>
                <Table.Th w={120}>Acciones</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {specialists.map((specialist) => (
                <Table.Tr key={specialist.id}>
                  <Table.Td>
                    <strong>
                      {specialist.firstName} {specialist.lastName}
                    </strong>
                  </Table.Td>
                  <Table.Td>{specialist.email}</Table.Td>
                  <Table.Td>{specialist.phoneNumber}</Table.Td>
                  <Table.Td>
                    <ActionIcon
                      size="sm"
                      variant="default"
                      onClick={() => handleSpecialistEdit(specialist)}
                      title="Editar especialista"
                    >
                      <IconEdit size={16} />
                    </ActionIcon>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        )}
      </Paper>
    </Container>
  );
}
