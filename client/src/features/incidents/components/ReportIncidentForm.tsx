import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from 'react-router-dom';
import { Input } from '../../../components/ui/Input';
import { Select } from '../../../components/ui/Select';
import { Textarea } from '../../../components/ui/Textarea';
import { Button } from '../../../components/ui/Button';
import { Alert } from '../../../components/ui/Alert';
import { getApiErrorMessage } from '../../../utils/apiError';
import { reportIncidentSchema, type ReportIncidentValues } from '../incident.schemas';
import { CATEGORY_LABELS, INCIDENT_CATEGORIES } from '../incident.types';
import { useCreateIncident } from '../hooks/useIncidents';
import { IncidentMap, type MapPoint } from './IncidentMap';

export const ReportIncidentForm: React.FC = () => {
  const navigate = useNavigate();
  const createIncident = useCreateIncident();
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<ReportIncidentValues>({
    resolver: zodResolver(reportIncidentSchema),
    defaultValues: { address: '' },
  });

  const [latitude, longitude] = watch(['latitude', 'longitude']);

  const pick = ({ latitude: lat, longitude: lng }: MapPoint) => {
    setValue('latitude', lat, { shouldValidate: true });
    setValue('longitude', lng, { shouldValidate: true });
  };

  const onSubmit = (values: ReportIncidentValues) =>
    createIncident.mutate(values, {
      onSuccess: (incident) => navigate(`/incidents/${incident.id}`, { replace: true }),
    });

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      {createIncident.isError && <Alert>{getApiErrorMessage(createIncident.error)}</Alert>}
      <Input label="Title" error={errors.title?.message} {...register('title')} />
      <Textarea
        label="What happened?"
        rows={4}
        error={errors.description?.message}
        {...register('description')}
      />
      <Select
        label="Category"
        defaultValue=""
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
        <legend className="text-xs font-medium text-slate-300">Location</legend>
        <p className="text-xs text-slate-500">Click the map, or type the coordinates.</p>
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
          error={errors.address?.message}
          {...register('address')}
        />
      </fieldset>

      <Button type="submit" className="w-full" isLoading={createIncident.isPending}>
        Submit report
      </Button>
    </form>
  );
};
