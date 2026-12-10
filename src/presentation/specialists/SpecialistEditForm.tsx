import { EMAIL_REGEX } from "../../util/constants";
import {
  Container,
  Paper,
  Stack,
  Group,
  Text,
  TextInput,
  Textarea,
  Button,
  Title,
  Alert,
  Radio,
  Avatar,
  FileInput,
  Loader,
  Tabs,
  Tooltip,
  ActionIcon,
} from "@mantine/core";
import { useToast } from "../../components/feedback/feedbackContext";
import { specialistService } from "../../services/specialistService";
import { PhoneInput } from "../../components/PhoneInput";
import { useState, type FormEvent } from "react";
import { SpecialistConfig } from "./SpecialistConfig";
import { IconInfoCircle } from "@tabler/icons-react";
import { useOnceEffect } from "../../hooks/useOnceEffect";
import { useRoles } from "../../hooks/useRoles";
import { isFeatureEnabled } from "../../config/features";
import { SpecialistAvailabilityManager, type AvailabilitySection } from "../availability/SpecialistAvailabilityManager";
import { SpecialistAccessPanel } from "./SpecialistAccessPanel";
import { SpecialistCompensation } from "./SpecialistCompensation";
import { SectionNavigation } from "../../components/SectionNavigation";

type SpecialistEditFormProps = {
  editingSpecialistId?: string;
  onCancel: () => void;
  onSaveSuccess: () => void;
};

export function SpecialistEditForm({
  editingSpecialistId,
  onCancel,
  onSaveSuccess,
}: SpecialistEditFormProps) {
  const canManageAccess = useRoles().can("specialists.access");
  const isAdmin = useRoles().isAdmin;
  const canManageAvailability =
    useRoles().can("availability.manage") && isFeatureEnabled("scheduling");
  const [error, setError] = useState("");
  const [showValidationErrors, setShowValidationErrors] = useState(false); // Para disparar los errores en los inputs
  const [saving, setSaving] = useState(false);
  const [selectedSection, setSelectedSection] = useState("general");
  const availabilitySection: AvailabilitySection | undefined =
    selectedSection === "availability.calendar" ? "calendar"
      : selectedSection === "availability.exceptions" ? "exceptions"
        : selectedSection === "availability.schedule" ? "schedule" : undefined;
  const toast = useToast();
  const [specialistForm, setSpecialistForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phoneNumber: "",
    notes: "",
    userId: "",
  });
  const [inviteAccess, setInviteAccess] = useState(false);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  // Al crear aun no hay id: la foto queda pendiente y se sube tras el POST
  const [pendingPhoto, setPendingPhoto] = useState<File | null>(null);
  const [isPhoneValid, setIsPhoneValid] = useState(false);

  async function handlePhotoChange(file: File | null) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("El archivo debe ser una imagen");
      return;
    }
    setError("");

    if (!editingSpecialistId) {
      setPendingPhoto(file);
      setPhotoUrl(URL.createObjectURL(file));
      return;
    }

    setUploadingPhoto(true);
    try {
      await specialistService.uploadPhoto(editingSpecialistId, file);
      const refreshed = await specialistService.getById(editingSpecialistId);
      setPhotoUrl(refreshed.photoUrl ?? null);
      toast.success("Foto actualizada satisfactoriamente");
    } catch (photoError) {
      setError(
        photoError instanceof Error
          ? photoError.message
          : "No se pudo subir la foto",
      );
    } finally {
      setUploadingPhoto(false);
    }
  }

  useOnceEffect(() => {
    if (!editingSpecialistId) return;

    (async () => {
      try {
        const fullSpecialist =
          await specialistService.getById(editingSpecialistId);
        setSpecialistForm({
          firstName: fullSpecialist.firstName,
          lastName: fullSpecialist.lastName,
          email: fullSpecialist.email ?? "",
          phoneNumber: fullSpecialist.phoneNumber ?? "",
          notes: fullSpecialist.notes ?? "",
          userId: fullSpecialist.user?.userId ?? "",
        });
        setPhotoUrl(fullSpecialist.photoUrl ?? null);
      } catch (requestError) {
        setError(
          requestError instanceof Error
            ? requestError.message
            : "No se pudo cargar el paciente",
        );
      }
    })();
  });

  async function handleSpecialistSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setError("");

    const isEmailValid = EMAIL_REGEX.test(specialistForm.email);
    const isFormValid =
      specialistForm.email.trim() !== "" &&
      isEmailValid &&
      isPhoneValid &&
      specialistForm.firstName.trim() !== "" &&
      specialistForm.lastName.trim() !== "";

    // Si alguien fuerza el submit o el botón está habilitado pero hay fallas:
    if (!isFormValid) {
      setShowValidationErrors(true); // Activa los mensajes rojos en los inputs
      setError(
        "Por favor, corrige los campos marcados en rojo antes de continuar.",
      );
      return;
    }
    const request = {
      firstName: specialistForm.firstName.trim(),
      lastName: specialistForm.lastName.trim(),
      email: specialistForm.email.trim() || undefined,
      phoneNumber: specialistForm.phoneNumber.trim() || undefined,
      notes: specialistForm.notes.trim() || undefined,
      inviteAccess: (!editingSpecialistId && inviteAccess) || undefined,
    };

    setSaving(true);
    try {
      if (editingSpecialistId) {
        await specialistService.update(editingSpecialistId, request);
      } else {
        const created = await specialistService.create(request);
        if (pendingPhoto) {
          await specialistService.uploadPhoto(created.id, pendingPhoto);
        }
      }
      toast.success(
        editingSpecialistId
          ? "Especialista actualizado satisfactoriamente"
          : inviteAccess
            ? "Especialista registrado con acceso al sistema"
            : "Especialista registrado satisfactoriamente",
      );
      onSaveSuccess();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "No se pudo guardar el especialista",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Container fluid px={{ base: "md", sm: "xl" }} py="xl">
      <Paper shadow="sm" p="lg" radius="md" mb="lg">
        {/* Header */}
        <Group justify="space-between" mb="lg">
          <Title order={2}>
            {editingSpecialistId
              ? `${specialistForm.firstName} ${specialistForm.lastName}`
              : "Nuevo Especialista"}
          </Title>
          <Button variant="default" onClick={onCancel} disabled={saving}>
            Volver a especialistas
          </Button>
        </Group>

        <SectionNavigation
          label="Secciones del especialista"
          defaultValue="general"
          value={selectedSection}
          onChange={setSelectedSection}
          sections={[
            { value: "general", label: "Datos generales" },
            ...(editingSpecialistId && canManageAvailability
              ? [{
                value: "availability", label: "Disponibilidad",
                children: [
                  { value: "availability.calendar", label: "Calendario" },
                  { value: "availability.exceptions", label: "Excepciones" },
                  { value: "availability.schedule", label: "Horario semanal" },
                ],
              }]
              : []),
            { value: "configuration", label: "Configuración" },
            ...(editingSpecialistId && isAdmin
              ? [{ value: "compensation", label: "Pago al especialista" }]
              : []),
          ]}
        >
          <Tabs.Panel value="general" pt="md">
            {/* Formulario */}
            <form onSubmit={handleSpecialistSubmit} noValidate>
              <Stack gap="md">
                {/* Error Alert */}
                {error && (
                  <Alert title="Error" color="red">
                    {error}
                  </Alert>
                )}

                {/* Foto de perfil */}
                <Group>
                  <Avatar
                    src={photoUrl}
                    size={80}
                    radius="xl"
                    name={`${specialistForm.firstName} ${specialistForm.lastName}`}
                  />
                  <FileInput
                    label="Foto de perfil"
                    placeholder="Seleccionar imagen"
                    accept="image/*"
                    disabled={uploadingPhoto}
                    rightSection={
                      uploadingPhoto ? <Loader size="xs" /> : undefined
                    }
                    onChange={handlePhotoChange}
                  />
                </Group>

                {/* Datos Personales */}
                <TextInput
                  className="text-field"
                  label="Nombre"
                  placeholder="Ej. Juan"
                  required
                  maxLength={50}
                  value={specialistForm.firstName}
                  onChange={(event) =>
                    setSpecialistForm((current) => ({
                      ...current,
                      firstName: event.target.value,
                    }))
                  }
                  error={
                    showValidationErrors && !specialistForm.firstName
                      ? "El nombre es obligatorio"
                      : ""
                  }
                />

                <TextInput
                  className="text-field"
                  label="Apellido"
                  placeholder="Ej. Pérez"
                  required
                  maxLength={50}
                  value={specialistForm.lastName}
                  onChange={(event) =>
                    setSpecialistForm((current) => ({
                      ...current,
                      lastName: event.target.value,
                    }))
                  }
                  error={
                    showValidationErrors && !specialistForm.lastName
                      ? "El apellido es obligatorio"
                      : ""
                  }
                />

                <TextInput
                  className="text-field"
                  label="Email"
                  required
                  placeholder="Ej. juan@correo.com"
                  maxLength={100}
                  value={specialistForm.email}
                  onChange={(event) =>
                    setSpecialistForm((current) => ({
                      ...current,
                      email: event.target.value,
                    }))
                  }
                  error={
                    showValidationErrors && !specialistForm.email
                      ? "El email es obligatorio"
                      : showValidationErrors &&
                          !EMAIL_REGEX.test(specialistForm.email)
                        ? "Ingresa un correo electrónico válido"
                        : undefined
                  }
                />

                {/* Fila con dos campos uno al lado del otro */}
                <Group grow preventGrowOverflow={false} gap="md">
                  <PhoneInput
                    className="text-field"
                    label="Teléfono/Celular de contacto"
                    required
                    value={specialistForm.phoneNumber}
                    onChange={(fullPhone, isValid) => {
                      setIsPhoneValid(isValid);
                      setSpecialistForm((current) => ({
                        ...current,
                        phoneNumber: fullPhone,
                      }));
                    }}
                    error={
                      showValidationErrors && !specialistForm.phoneNumber
                        ? "El teléfono es obligatorio"
                        : ""
                    }
                  />

                  <TextInput
                    className="text-field"
                    label="Número de colegiatura (opcional)"
                    placeholder="Ej. CPsP 12345 o CMP 67890"
                    rightSection={
                      <Tooltip
                        label="Código asignado por el colegio profesional correspondiente"
                        position="top"
                      >
                        <ActionIcon variant="subtle" color="gray" size="sm">
                          <IconInfoCircle size={16} />
                        </ActionIcon>
                      </Tooltip>
                    }
                    w={{ base: "100%", sm: 320 }} // Ancho recomendado para un código corto
                  />
                </Group>

                {/* Notas */}
                <Textarea
                  className="text-field"
                  label="Notas (opcional)"
                  placeholder="Ej. Especialista en terapia cognitiva"
                  rows={4}
                  value={specialistForm.notes}
                  onChange={(event) =>
                    setSpecialistForm((current) => ({
                      ...current,
                      notes: event.target.value,
                    }))
                  }
                />

                {canManageAccess &&
                  (editingSpecialistId ? (
                    <SpecialistAccessPanel
                      key={editingSpecialistId}
                      specialistId={editingSpecialistId}
                      disabled={saving}
                    />
                  ) : (
                    <Paper withBorder p="md" radius="md">
                      <Radio.Group
                        label="Acceso al sistema"
                        value={inviteAccess ? "invite" : "none"}
                        onChange={(value) =>
                          setInviteAccess(value === "invite")
                        }
                      >
                        <Stack gap="sm" mt="sm">
                          <Radio
                            value="none"
                            label="Sin acceso por ahora"
                            description="Recepción o administración gestionará su agenda."
                          />
                          <Radio
                            value="invite"
                            label="Brindar acceso al sistema"
                            description="Recibirá una contraseña temporal en su correo. Si ya tiene cuenta en esta clínica, conservará su contraseña."
                          />
                        </Stack>
                      </Radio.Group>
                    </Paper>
                  ))}

                {/* Botones de acción */}
                <Group justify="flex-end" mt="lg">
                  <Button
                    variant="default"
                    onClick={onCancel}
                    disabled={saving}
                  >
                    Cancelar
                  </Button>
                  <Button type="submit" loading={saving}>
                    {!editingSpecialistId && inviteAccess
                      ? "Guardar y brindar acceso"
                      : "Guardar especialista"}
                  </Button>
                </Group>
              </Stack>
            </form>
          </Tabs.Panel>
          {editingSpecialistId && canManageAvailability && (
            <Tabs.Panel value={availabilitySection ? selectedSection : "availability"} pt="md">
              <SpecialistAvailabilityManager
                specialistId={editingSpecialistId}
                section={availabilitySection}
              />
            </Tabs.Panel>
          )}
          <Tabs.Panel value="configuration">
            {editingSpecialistId ? (
              <SpecialistConfig
                key={editingSpecialistId}
                editingSpecialistId={editingSpecialistId}
                saving={saving}
                onCancel={() => {}}
                onSaveSuccess={onSaveSuccess}
              />
            ) : (
              <Text pt="md">
                Guarda al especialista antes de configurar su agenda.
              </Text>
            )}
          </Tabs.Panel>
          {editingSpecialistId && isAdmin && (
            <Tabs.Panel value="compensation" pt="md">
              <SpecialistCompensation specialistId={editingSpecialistId} />
            </Tabs.Panel>
          )}
        </SectionNavigation>
      </Paper>
    </Container>
  );
}
