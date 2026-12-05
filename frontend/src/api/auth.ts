import type { StaffLoginRequest, StaffLoginResponse } from '../types/order'
import { API_BASE_URL, parseErrorResponse } from './orders'

export async function staffLogin(
  payload: StaffLoginRequest,
): Promise<StaffLoginResponse> {
  const res = await fetch(`${API_BASE_URL}/auth/staff/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  })

  if (!res.ok) {
    throw await parseErrorResponse(res)
  }

  return (await res.json()) as StaffLoginResponse
}
