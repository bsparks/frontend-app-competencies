import { useParams } from 'react-router-dom';

/**
 * Returns the ID of the learner whose progress course staff are viewing,
 * or undefined when a learner is viewing their own Progress tab.
 */
const useTargetUserId = (): string | undefined => useParams().targetUserId;

export default useTargetUserId;
