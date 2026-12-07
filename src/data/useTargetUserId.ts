import { useParams } from 'react-router-dom';

/**
 * Returns the ID of the learner whose progress course staff are viewing,
 * or undefined when a learner is viewing their own Progress tab.
 *
 * It reads the `targetUserId` param of the Learning app's
 * `progress/:targetUserId` route, which Learning does not publish as a
 * contract.  It is also undefined when staff masquerade ("View this course
 * as"), because the URL stays `/progress`.
 *
 * If Learning starts passing the learner's ID to the Progress tab slots as a
 * prop, read that prop and delete this hook.
 */
const useTargetUserId = (): string | undefined => useParams().targetUserId;

export default useTargetUserId;
