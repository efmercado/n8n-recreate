export interface IUser {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  role: UserRole;
  isOwner: boolean;
  settings?: IUserSettings;
  createdAt: Date;
  updatedAt: Date;
  lastLoginAt?: Date;
}

export type UserRole = 'owner' | 'admin' | 'member' | 'guest';

export interface IUserSettings {
  theme?: 'light' | 'dark' | 'system';
  timezone?: string;
  language?: string;
  isOnboarded?: boolean;
  showWelcome?: boolean;
  npsSurvey?: INpsSurveyState;
}

export interface INpsSurveyState {
  responded?: boolean;
  lastShownAt?: number;
}

export interface IUserCredentials {
  id: string;
  email: string;
  password: string;
  salt: string;
}

export interface ILoginRequest {
  email: string;
  password: string;
}

export interface ILoginResponse {
  user: IPublicUser;
  token: string;
  refreshToken: string;
}

export interface IRegisterRequest {
  email: string;
  password: string;
  firstName?: string;
  lastName?: string;
}

export interface IPublicUser {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  role: UserRole;
  isOwner: boolean;
  createdAt: Date;
}

export interface IPasswordResetRequest {
  email: string;
}

export interface IPasswordResetConfirm {
  token: string;
  password: string;
}

export interface IUpdateUserRequest {
  firstName?: string;
  lastName?: string;
  email?: string;
  settings?: Partial<IUserSettings>;
}

export interface IChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

export interface IOAuthProvider {
  name: string;
  displayName: string;
  icon: string;
  authUrl: string;
  tokenUrl: string;
  scope: string[];
}

export interface IOAuthToken {
  accessToken: string;
  refreshToken?: string;
  expiresAt?: Date;
  tokenType: string;
  scope?: string;
}

export interface IApiKey {
  id: string;
  userId: string;
  label: string;
  apiKey: string;
  createdAt: Date;
  lastUsedAt?: Date;
}
