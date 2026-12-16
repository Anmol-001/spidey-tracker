import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from 'react-router-dom';
import { ImagePlus, LocateFixed, X } from 'lucide-react';
import {
  Input,
  ERROR_TEXT_CLASS,
  HINT_TEXT_CLASS,
  LABEL_CLASS,
} from '../../../components/ui/Input';
import { Textarea } from '../../../components/ui/Textarea';
import { Button } from '../../../components/ui/Button';
import { Alert } from '../../../components/ui/Alert';
import { cn } from '../../../utils/cn';
import { getApiErrorMessage } from '../../../utils/apiError';
import { reportIncidentSchema, type ReportIncidentValues } from '../incident.schemas';
import {
  CATEGORY_LABELS,
  INCIDENT_CATEGORIES,
  MAX_ATTACHMENTS,
  type IncidentDetail,
} from '../incident.types';
import { CATEGORY_DETAILS } from '../categories';
import { useCreateIncident, useUpdateIncident } from '../hooks/useIncidents';
import { useLocateUser } from '../hooks/useLocateUser';
import { uploadAttachment } from '../services/incident.api';
import { preparePhoto } from '../photo';
import { IncidentMap, type MapPoint } from './IncidentMap';

/** Navigation state the detail page reads after a report whose photos did not all upload */
export interface ReportNavigationState {
  failedPhotos?: number;
}

export interface ReportIncidentFormProps {
  /** Edit this incident instead of reporting a new one (photos are managed on its page) */
  incident?: IncidentDetail;
}

/** A titled part of the form, separated from the next by a hairline */
const FormSection: React.FC<{ title: string; hint?: string; children: React.ReactNode }> = ({
  title,
  hint,
  children,
}) => (
  <section className="space-y-4 border-t border-line pt-6">
    <div className="space-y-1">
      <h2 className="heading-display text-2xl">{title}</h2>
      {hint && <p className="text-sm text-ink-muted">{hint}</p>}
    </div>
    {children}
  </section>
);

/** Thumbnails of the photos picked for a new report, before it is sent */
const PhotoPreview: React.FC<{ files: File[]; onRemove: (index: number) => void }> = ({
  files,
  onRemove,
}) => {
  const [urls, setUrls] = useState<string[]>([]);
  useEffect(() => {
    const next = files.map((file) => URL.createObjectURL(file));
    setUrls(next);
    return () => next.forEach((url) => URL.revokeObjectURL(url));
  }, [files]);

  return (
    <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
      {urls.map((url, i) => (
        <li key={url} className="relative">
          <img src={url} alt="" className="aspect-square w-full rounded-lg bg-mist object-cover" />
          <button
            type="button"
            onClick={() => onRemove(i)}
            className="absolute right-1.5 top-1.5 rounded-full bg-ink/80 p-1 text-white hover:bg-ink"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="sr-only">Remove photo {i + 1}</span>
          </button>
        </li>
      ))}
    </ul>
  );
};

export const ReportIncidentForm: React.FC<ReportIncidentFormProps> = ({ incident }) => {
  const navigate = useNavigate();
  const createIncident = useCreateIncident();
  const updateIncident = useUpdateIncident(incident?.id ?? '');
  const mutation = incident ? updateIncident : createIncident;
  const [photos, setPhotos] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<ReportIncidentValues>({
    resolver: zodResolver(reportIncidentSchema),
    defaultValues: incident
      ? {
          title: incident.title,
          description: incident.description,
          category: incident.category,
          latitude: incident.latitude,
          longitude: incident.longitude,
          address: incident.address ?? '',
        }
      : { address: '' },
  });

  const [latitude, longitude, category] = watch(['latitude', 'longitude', 'category']);

  const pick = ({ latitude: lat, longitude: lng }: MapPoint) => {
    setValue('latitude', lat, { shouldValidate: true });
    setValue('longitude', lng, { shouldValidate: true });
  };

  const { locate, locating, error: locateError } = useLocateUser();
  const pickMyLocation = async () => {
    const position = await locate();
    if (position) pick(position);
  };

  const onSubmit = (values: ReportIncidentValues) => {
    if (incident) {
      updateIncident.mutate(values, {
        onSuccess: () => navigate(`/incidents/${incident.id}`, { replace: true }),
      });
      return;
    }
    createIncident.mutate(values, {
      onSuccess: async (created) => {
        // The report exists now; a failed photo is reported on its page, never resubmitted
        setUploading(true);
        let failedPhotos = 0;
        for (const photo of photos) {
          try {
            await uploadAttachment(created.id, await preparePhoto(photo));
          } catch {
            failedPhotos += 1;
          }
        }
        const state: ReportNavigationState = { failedPhotos };
        navigate(`/incidents/${created.id}`, { replace: true, state });
      },
    });
  };

  const categoryError = errors.category?.message;

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-8">
      {mutation.isError && <Alert>{getApiErrorMessage(mutation.error)}</Alert>}

      <FormSection title="What is wrong?">
        <fieldset
          className="space-y-2"
          aria-describedby={categoryError ? 'category-error' : undefined}
        >
          <legend className={cn(LABEL_CLASS, 'mb-2')}>Category</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {INCIDENT_CATEGORIES.map((c) => {
              const Icon = CATEGORY_DETAILS[c].icon;
              return (
                <label
                  key={c}
                  className={cn(
                    'relative flex min-h-[4.5rem] cursor-pointer flex-col justify-between gap-2 rounded-md border p-3 transition-colors',
                    'has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-600 has-[:focus-visible]:ring-offset-2',
                    category === c
                      ? 'border-brand-600 bg-brand-50 text-brand-800'
                      : 'border-line-strong text-ink hover:border-ink-muted hover:bg-mist',
                  )}
                >
                  <input
                    type="radio"
                    value={c}
                    className="absolute inset-0 cursor-pointer opacity-0"
                    {...register('category')}
                  />
                  <Icon
                    className={cn('h-5 w-5', category === c ? 'text-brand-700' : 'text-ink-muted')}
                    aria-hidden="true"
                  />
                  <span className="text-sm font-semibold leading-tight">{CATEGORY_LABELS[c]}</span>
                </label>
              );
            })}
          </div>
          {category && !categoryError && (
            <p className={HINT_TEXT_CLASS}>{CATEGORY_DETAILS[category].hint}.</p>
          )}
          {categoryError && (
            <p id="category-error" className={ERROR_TEXT_CLASS}>
              {categoryError}
            </p>
          )}
        </fieldset>

        <Input
          label="Title"
          placeholder="e.g. Deep pothole outside the bus depot"
          error={errors.title?.message}
          {...register('title')}
        />
        <Textarea
          label="What happened?"
          placeholder="What is wrong, since when, and who it affects"
          rows={4}
          error={errors.description?.message}
          {...register('description')}
        />
      </FormSection>

      <FormSection
        title="Where is it?"
        hint="Tap the map, use your location, or type the coordinates."
      >
        <div className="space-y-2">
          <Button
            variant="outline"
            size="sm"
            isLoading={locating}
            onClick={() => void pickMyLocation()}
          >
            {!locating && <LocateFixed className="h-4 w-4" aria-hidden="true" />}
            {locating ? 'Locating…' : 'Use my location'}
          </Button>
          {locateError && (
            <p role="alert" className={ERROR_TEXT_CLASS}>
              {locateError}
            </p>
          )}
        </div>
        <IncidentMap
          point={{ latitude, longitude }}
          onPick={pick}
          className="z-0 h-72 w-full rounded-xl border border-line sm:h-80"
        />
        <div className="grid grid-cols-2 gap-3">
          <Input
            label="Latitude"
            type="number"
            step="any"
            inputMode="decimal"
            error={errors.latitude?.message}
            {...register('latitude', { valueAsNumber: true })}
          />
          <Input
            label="Longitude"
            type="number"
            step="any"
            inputMode="decimal"
            error={errors.longitude?.message}
            {...register('longitude', { valueAsNumber: true })}
          />
        </div>
        <Input
          label="Address or landmark (optional)"
          placeholder="e.g. FC Road near Goodluck Chowk, Pune"
          error={errors.address?.message}
          {...register('address')}
        />
      </FormSection>

      {!incident && (
        <FormSection
          title="Photos"
          hint="A clear photo helps the ward find and judge the problem. Location data is removed before upload."
        >
          {photos.length > 0 && (
            <PhotoPreview
              files={photos}
              onRemove={(index) => setPhotos((all) => all.filter((_, i) => i !== index))}
            />
          )}
          {photos.length < MAX_ATTACHMENTS && (
            <label
              htmlFor="report-photos"
              className="flex cursor-pointer items-center gap-3 rounded-md border border-dashed border-line-strong px-4 py-4 text-ink-muted transition-colors hover:border-brand-600 hover:bg-brand-50 hover:text-brand-800 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-600 has-[:focus-visible]:ring-offset-2"
            >
              <ImagePlus className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span className="text-sm">
                <span className="font-semibold text-ink">
                  Photos (optional, up to {MAX_ATTACHMENTS})
                </span>
                <span className="block">
                  {photos.length > 0
                    ? `${photos.length} added. Add ${MAX_ATTACHMENTS - photos.length} more.`
                    : 'Choose photos or take one with your camera.'}
                </span>
              </span>
              <input
                id="report-photos"
                type="file"
                accept="image/*"
                multiple
                className="sr-only"
                onChange={(e) => {
                  const picked = Array.from(e.target.files ?? []);
                  setPhotos((all) => [...all, ...picked].slice(0, MAX_ATTACHMENTS));
                  e.target.value = '';
                }}
              />
            </label>
          )}
        </FormSection>
      )}

      <div className="flex flex-col-reverse gap-3 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-ink-faint">
          {incident
            ? 'Your changes are recorded in the issue history.'
            : 'You can edit your report while it is open.'}
        </p>
        <Button
          type="submit"
          size="lg"
          className="w-full sm:w-auto"
          isLoading={mutation.isPending || uploading}
        >
          {uploading ? 'Uploading photos…' : incident ? 'Save changes' : 'Submit report'}
        </Button>
      </div>
    </form>
  );
};
