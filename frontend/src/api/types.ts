// Hand-written from the backend DTOs (auth package). Replace with generated
// OpenAPI types once the wider API is used (step 4).

export type Role = 'SUPER_ADMIN' | 'ADMIN' | 'TRAINER' | 'STUDENT' | 'COUNSELOR' | 'ACCOUNTANT'

export type UserStatus = 'ACTIVE' | 'INACTIVE' | 'LOCKED'

export type CurrentUser = {
  id: number
  email: string
  firstName: string
  lastName: string
  fullName: string
  phone: string | null
  role: Role
  status: UserStatus
  organizationId: number | null
  organizationName: string | null
  lastLoginAt: string | null
}

export type AuthResponse = {
  token: string
  refreshToken: string
  tokenType: string
  expiresIn: number
  email: string
  role: Role
  user: CurrentUser
}

/** Envelope every backend endpoint returns. */
export type ApiEnvelope<T> = {
  success: boolean
  message: string
  data?: T
  errors?: Record<string, string>
  timestamp: string
}
