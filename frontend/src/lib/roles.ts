import i18n from '../i18n'

// Display titles for support staff. The Owner (superuser) is the Team Lead; a
// plain staff account is a Support Operator. Returns null for regular customers.
export function roleLabel(user: { is_superuser?: boolean; is_staff?: boolean } | null): string | null {
  if (!user) return null
  if (user.is_superuser) return i18n.t('common:roles.lead')
  if (user.is_staff) return i18n.t('common:roles.operator')
  return null
}
