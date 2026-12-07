/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Modal, Button } from '../../design-system';
import CustomerProposalWorkspace from './CustomerProposalWorkspace';

export default function CustomerProposalModal({
  isOpen,
  onClose,
  event,
  linkedBooking = null,
  onProposalCreated,
  onProposalUpdated,
}) {
  if (!event) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Customer Proposal Studio — ${event.event_code}`}
      subtitle="Customize executive/travel template, export multi-page A4 PDF, and compose customer Gmail"
      size="2xl"
      footer={
        <div className="w-full flex items-center justify-end">
          <Button type="button" variant="secondary" size="sm" onClick={onClose}>
            Close Proposal Studio
          </Button>
        </div>
      }
    >
      <CustomerProposalWorkspace
        event={event}
        linkedBooking={linkedBooking}
        onProposalCreated={onProposalCreated}
        onProposalUpdated={onProposalUpdated}
      />
    </Modal>
  );
}
