import { AuthNote } from '@/presentation/features/account/components/auth-note';
import { useAccountDeletion } from '@/presentation/hooks/use-auth';

/** Says the account is deleted, only once the server and this phone have both confirmed it. */
export function DeletedNote() {
  const deletion = useAccountDeletion();
  if (deletion === 'deleted') {
    return (
      <AuthNote kind="done" text="Your account is deleted, and so is everything saved here." />
    );
  }
  if (deletion === 'phone-left') {
    return (
      <AuthNote text="Your account is deleted, but some of what’s saved here couldn’t be removed yet. Close the app and open it again to finish." />
    );
  }
  return null;
}
