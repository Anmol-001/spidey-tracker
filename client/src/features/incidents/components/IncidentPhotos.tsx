import React, { useEffect, useState } from 'react';
import { Alert } from '../../../components/ui/Alert';
import { buttonClass } from '../../../components/ui/Button';
import { getApiErrorMessage } from '../../../utils/apiError';
import type { AuthUser } from '../../auth/auth.types';
import { canAddPhotos, canRemovePhoto } from '../incident.permissions';
import { MAX_ATTACHMENTS, type IncidentDetail } from '../incident.types';
import { attachmentUrl, fetchAttachment } from '../services/incident.api';
import { useDeleteAttachment, useUploadAttachment } from '../hooks/useIncidents';
import { preparePhoto } from '../photo';

/** Photos need the access token, so they are downloaded and shown through a blob: URL */
const AttachmentImage: React.FC<{ url: string; alt: string }> = ({ url, alt }) => {
  const [src, setSrc] = useState<string>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let objectUrl: string | undefined;
    let cancelled = false;
    fetchAttachment(url).then(
      (blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setSrc(objectUrl);
      },
      () => {
        if (!cancelled) setFailed(true);
      },
    );
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [url]);

  if (failed) {
    return (
      <div className="flex aspect-square items-center justify-center rounded-lg border border-dark-700 text-xs text-slate-500">
        Photo unavailable
      </div>
    );
  }
  if (!src) {
    return <div className="aspect-square animate-pulse rounded-lg bg-dark-800" />;
  }
  return (
    <a href={src} target="_blank" rel="noreferrer" className="block">
      <img
        src={src}
        alt={alt}
        className="aspect-square w-full rounded-lg border border-dark-700 object-cover"
      />
    </a>
  );
};

export interface IncidentPhotosProps {
  incident: IncidentDetail;
  user: AuthUser;
}

export const IncidentPhotos: React.FC<IncidentPhotosProps> = ({ incident, user }) => {
  const upload = useUploadAttachment(incident.id);
  const remove = useDeleteAttachment(incident.id);
  const [prepareError, setPrepareError] = useState<string>();
  const mayAdd = canAddPhotos(incident, user);
  const room = MAX_ATTACHMENTS - incident.attachments.length;

  if (incident.attachments.length === 0 && !mayAdd) return null;

  const addPhotos = async (files: File[]) => {
    setPrepareError(undefined);
    upload.reset();
    remove.reset();
    for (const file of files.slice(0, room)) {
      let photo: Blob;
      try {
        photo = await preparePhoto(file);
      } catch (error) {
        setPrepareError(error instanceof Error ? error.message : 'Could not process the photo.');
        return;
      }
      // Upload errors surface through upload.error
      if (!(await upload.mutateAsync(photo).catch(() => null))) return;
    }
  };

  const mutationError = upload.error ?? remove.error;

  return (
    <section aria-labelledby="photos-heading" className="space-y-3">
      <h2 id="photos-heading" className="font-heading font-semibold text-white">
        Photos
      </h2>
      {prepareError && <Alert>{prepareError}</Alert>}
      {mutationError && <Alert>{getApiErrorMessage(mutationError)}</Alert>}

      {incident.attachments.length > 0 ? (
        <ul className="grid grid-cols-3 gap-2">
          {incident.attachments.map((attachment, i) => (
            <li key={attachment.id} className="space-y-1">
              <AttachmentImage
                url={attachmentUrl(incident.id, attachment.id)}
                alt={`Photo ${i + 1} of ${incident.title}`}
              />
              {canRemovePhoto(attachment, user) && (
                <button
                  type="button"
                  className="text-xs text-slate-400 hover:text-red-400 disabled:opacity-50"
                  disabled={remove.isPending}
                  onClick={() => remove.mutate(attachment.id)}
                >
                  Remove<span className="sr-only"> photo {i + 1}</span>
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-slate-500">No photos yet.</p>
      )}

      {mayAdd && room > 0 && (
        <label
          className={buttonClass(
            'secondary',
            'sm',
            'cursor-pointer focus-within:ring-2 focus-within:ring-slate-400',
          )}
        >
          {upload.isPending ? 'Uploading…' : `Add photos (${room} left)`}
          <input
            type="file"
            accept="image/*"
            multiple
            className="sr-only"
            disabled={upload.isPending}
            onChange={(e) => {
              void addPhotos(Array.from(e.target.files ?? []));
              e.target.value = '';
            }}
          />
        </label>
      )}
    </section>
  );
};
