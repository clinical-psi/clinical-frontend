export type CreateUser = {
  firstName: string;
  lastName: string;
  email: string;
  isActive: boolean;
  roles: CreateRole[];
};

export type CreateRole = {
  roleName: string;
};

export type CreateUserResponse = {
  userId: string | number;
  email: string;
  temporaryPassword: string | null;
};
