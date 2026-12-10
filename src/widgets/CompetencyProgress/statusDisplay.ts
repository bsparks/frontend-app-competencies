import type { ComponentType } from 'react';
import type { MessageDescriptor } from '@openedx/frontend-base';
import { CheckCircle, Contrast, RemoveCircle } from '@openedx/paragon/icons';
import type { DisplayStatus } from '@src/data/types';
import AvailableIcon from './AvailableIcon';
import messages from './messages';

/**
 * The icon, label, and class name that show each display status. Shared by every
 * place that renders a status, so they stay in step.
 */
const statusDisplay: Record<DisplayStatus, { icon: ComponentType; label: MessageDescriptor; className: string }> = {
  Available: {
    icon: AvailableIcon,
    label: messages.statusAvailable,
    className: 'competency-status-available',
  },
  PartiallyAttempted: {
    icon: Contrast,
    label: messages.statusPartiallyAttempted,
    className: 'competency-status-partially-attempted',
  },
  AttemptedNotDemonstrated: {
    icon: RemoveCircle,
    label: messages.statusNotDemonstrated,
    className: 'competency-status-not-demonstrated',
  },
  Demonstrated: {
    icon: CheckCircle,
    label: messages.statusDemonstrated,
    className: 'competency-status-demonstrated',
  },
};

export default statusDisplay;
