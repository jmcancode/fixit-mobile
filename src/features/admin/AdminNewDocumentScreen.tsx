import React from 'react';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {useAsync} from '@/hooks/useAsync';
import {getDocuments, sendOfficeInvoice, sendOfficeQuote} from '@/services/admin';
import {DocumentEditor} from '@/features/shared/DocumentEditor';
import type {AdminStackParamList} from '@/navigation/types';

type Props = NativeStackScreenProps<AdminStackParamList, 'AdminNewDocument'>;

/**
 * The office prices a request and sends a quote or an invoice, the same editor
 * the crew uses. Works on any request, booked or not; the customer sees it as
 * from XTM Construction.
 */
export function AdminNewDocumentScreen({navigation, route}: Props) {
  const {source, jobId, kind} = route.params;
  const ctx = useAsync(() => getDocuments(source, jobId), [source, jobId]);
  return (
    <DocumentEditor
      kind={kind}
      pricing={ctx.data?.pricing}
      loading={ctx.loading && !ctx.data}
      error={ctx.error}
      onRetry={ctx.reload}
      send={(input) =>
        kind === 'quote'
          ? sendOfficeQuote(source, jobId, input)
          : sendOfficeInvoice(source, jobId, input)
      }
      onSent={() => navigation.goBack()}
      noAddress='This request has no customer account or email, so there’s no one to send it to.'
    />
  );
}
