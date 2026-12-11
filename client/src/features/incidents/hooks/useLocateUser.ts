import { useState } from 'react';
import { locateUser } from '../geo';

/** `locate` resolves to the user's position, or to null after setting `error` */
export function useLocateUser() {
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string>();

  const locate = async () => {
    setLocating(true);
    setError(undefined);
    try {
      return await locateUser();
    } catch (e) {
      setError((e as Error).message);
      return null;
    } finally {
      setLocating(false);
    }
  };

  return { locate, locating, error };
}
