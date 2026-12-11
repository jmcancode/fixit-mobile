import React from 'react';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {useAsync} from '@/hooks/useAsync';
import {getJobDocuments, sendInvoice, sendQuote} from '@/services/tech';
import {DocumentEditor} from '@/features/shared/DocumentEditor';
import type {TechStackParamList} from '@/navigation/types';

type Props = NativeStackScreenProps<TechStackParamList, 'TechDocument'>;

/** The crew prices the job they're on and sends a quote or an invoice. */
export function TechDocumentScreen({navigation, route}: Props) {
  const {jobId, kind} = route.params;
  const ctx = useAsync(() => getJobDocuments(jobId), [jobId]);
  return (
    <DocumentEditor
      kind={kind}
      pricing={ctx.data?.pricing}
      loading={ctx.loading && !ctx.data}
      error={ctx.error}
      onRetry={ctx.reload}
      send={(input) =>
        kind === 'quote' ? sendQuote(jobId, input) : sendInvoice(jobId, input)
      }
      onSent={() => navigation.goBack()}
      noAddress='This job has no customer account or email. Ask the office to add one.'
    />
  );
}
