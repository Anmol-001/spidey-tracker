import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from 'react-router-dom';
import { LocateFixed } from 'lucide-react';
import { Input } from '../../../components/ui/Input';
import { Select } from '../../../components/ui/Select';
import { Textarea } from '../../../components/ui/Textarea';
import { Button } from '../../../components/ui/Button';
import { Alert } from '../../../components/ui/Alert';
import { getApiErrorMessage } from '../../../utils/apiError';
import { reportIncidentSchema, type ReportIncidentValues } from '../incident.schemas';
import {
  CATEGORY_LABELS,
  INCIDENT_CATEGORIES,
  MAX_ATTACHMENTS,
  type IncidentDetail,
} from '../incident.types';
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

  const [latitude, longitude] = watch(['latitude', 'longitude']);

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

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      {mutation.isError && <Alert>{getApiErrorMessage(mutation.error)}</Alert>}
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
      <Select
        label="Category"
        defaultValue={incident?.category ?? ''}
        error={errors.category?.message}
        {...register('category')}
      >
        <option value="" disabled>
          Choose a category
        </option>
        {INCIDENT_CATEGORIES.map((c) => (
          <option key={c} value={c}>
            {CATEGORY_LABELS[c]}
          </option>
        ))}
      </Select>

      <fieldset className="space-y-2">
        <legend className="text-xs font-medium text-slate-700">Location</legend>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-slate-500">
            Click the map, use your location, or type the coordinates.
          </p>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            isLoading={locating}
            onClick={() => void pickMyLocation()}
          >
            {!locating && <LocateFixed className="h-4 w-4" aria-hidden="true" />}
            {locating ? 'Locating…' : 'Use my location'}
          </Button>
        </div>
        {locateError && (
          <p role="alert" className="text-xs text-red-600">
            {locateError}
          </p>
        )}
        <IncidentMap point={{ latitude, longitude }} onPick={pick} />
        <div className="grid grid-cols-2 gap-3">
          <Input
            label="Latitude"
            type="number"
            step="any"
            error={errors.latitude?.message}
            {...register('latitude', { valueAsNumber: true })}
          />
          <Input
            label="Longitude"
            type="number"
            step="any"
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
      </fieldset>

      {!incident && (
        <div className="space-y-1.5">
          <label htmlFor="report-photos" className="text-xs font-medium text-slate-700">
            Photos (optional, up to {MAX_ATTACHMENTS})
          </label>
          <input
            id="report-photos"
            type="file"
            accept="image/*"
            multiple
            onChange={(e) => setPhotos(Array.from(e.target.files ?? []).slice(0, MAX_ATTACHMENTS))}
            className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-slate-800"
          />
          {photos.length > 0 && (
            <p className="text-xs text-slate-500">
              {photos.length} selected. Location data is removed from photos before upload.
            </p>
          )}
        </div>
      )}

      <Button type="submit" className="w-full" isLoading={mutation.isPending || uploading}>
        {uploading ? 'Uploading photos…' : incident ? 'Save changes' : 'Submit report'}
      </Button>
    </form>
  );
};
