export type Specialist = {
  id: string;
  firstName: string;
  lastName: string;
  shortName: string;
  agendaColor?: string;
  canScheduleAppointments?: boolean;
  notifyOnAppointment?: boolean;
  user?: {
    userId: string;
    email?: string | null;
  };
  notes?: string;
  email?: string | null;
  phoneNumber?: string | null;
  photoUrl?: string | null;
};

export type SpecialistAppointment = {
  status: import("../data/http/appointmentsApi").AppointmentStatus;
  appointmentMode: import("../data/http/appointmentsApi").AppointmentMode;
  specialist?: {
    agendaColor?: string;
  };
  id: string;
  appointmentStartDate: string;
  appointmentEndDate: string;
  notes?: string;
  patient?: {
    firstName?: string;
    lastName?: string;
  };
};
