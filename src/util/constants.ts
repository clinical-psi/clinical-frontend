import {
  IconUserCheck,
  IconUserX,
  IconPlayerPause,
  IconClock,
} from "@tabler/icons-react";

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const ROLES_CONFIG = [
  { value: "ADMIN", label: "Administrador", color: "red" },
  { value: "TENANT_ADMIN", label: "Administrador de clínica", color: "orange" },
  { value: "TENANT_ASSISTANT", label: "Asistente de clínica", color: "blue" },
  { value: "SPECIALIST", label: "Especialista", color: "teal" },
  { value: "USER", label: "Usuario", color: "gray" },
] as const;

export const ROLE_OPTIONS = ROLES_CONFIG.map(({ value, label }) => ({
  value,
  label,
}));

export const PATIENT_STATUS_STYLES: Record<
  string,
  { label: string; color: string }
> = {
  ACTIVE: { label: "Activo", color: "green" },
  WAITING: { label: "En espera", color: "yellow" },
  COMPLETED: { label: "Alta", color: "blue" },
  DROPPED: { label: "Abandono", color: "red" },
  INACTIVE: { label: "En pausa", color: "gray" },
};

export const DOCUMENT_TYPES = [
  { value: "DNI", label: "DNI" },
  { value: "PASAPORTE", label: "Pasaporte" },
  { value: "CE", label: "Carné de extranjería" },
  { value: "OTRO", label: "Otro" },
];

export const GENDER_OPTIONS = [
  { value: "MASCULINO", label: "Masculino" },
  { value: "FEMENINO", label: "Femenino" },
  { value: "OTRO", label: "Otro" },
];
// Definición de las opciones con sus descripciones
const TRANSITION_RULES: Record<
  string,
  Array<{
    id: string;
    label: string;
    description: string;
    color: string;
    icon: any;
  }>
> = {
  // Si está Activo o En espera, puede pasar a los estados de cierre/pausa
  ACTIVE_OR_WAITING: [
    {
      id: "ACTIVE",
      label: "Activo",
      description: "El paciente está actualmente activo en el tratamiento.",
      color: "green",
      icon: IconUserCheck,
    },
    {
      id: "COMPLETED",
      label: "Alta",
      description: "Se completó su tratamiento exitosamente.",
      color: "blue",
      icon: IconUserCheck,
    },
    {
      id: "DROPPED",
      label: "Abandono",
      description: "No se obtuvo respuesta del paciente.",
      color: "red",
      icon: IconUserX,
    },
    {
      id: "INACTIVE",
      label: "En pausa",
      description:
        "El paciente solicitó darse un tiempo; se le contactará más adelante.",
      color: "gray",
      icon: IconPlayerPause,
    },
  ],
  // Si ya está en pausa, abandonó o tiene alta, solo puede volver a "En espera"
  RESTRICTED: [
    {
      id: "WAITING",
      label: "En espera",
      description: "Regresar al flujo de espera o reanudación de contacto.",
      color: "yellow",
      icon: IconClock,
    },
  ],
};
export { TRANSITION_RULES };

// Definición de las opciones con sus descripciones
const ROLES_TRANSITION_RULES: Record<
  string,
  Array<{
    id: string;
    label: string;
  }>
> = {
  SPECIALIST: [
    {
      id: "TENANT_ADMIN",
      label: "Admin. de Clínica",
    },
    {
      id: "SPECIALIST",
      label: "Especialista",
    },
  ],
  // Si ya está en pausa, abandonó o tiene alta, solo puede volver a "En espera"
  TENANT_ADMIN: [
    {
      id: "SPECIALIST",
      label: "Especialista",
    },
  ],
};
export { ROLES_TRANSITION_RULES };
