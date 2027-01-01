import { getAvatarTone, getInitials } from '../utils/chatHelpers';
import { UsersIcon } from './Icons';

const SIZE_CLASSES = {
  xs: 'w-6 h-6 text-[10px]',
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-sm',
  lg: 'w-12 h-12 text-base',
};

function Avatar({ name = '?', seed, size = 'md', isGroup = false, className = '' }) {
  const tone = getAvatarTone(seed || name);
  const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.md;
  const radiusClass = isGroup ? 'rounded-xl' : 'rounded-full';

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 font-semibold select-none bg-gradient-to-br ring-1 ${tone} ${sizeClass} ${radiusClass} ${className}`}
      title={name}
    >
      {isGroup && size !== 'xs' ? (
        <UsersIcon className={size === 'lg' ? 'w-6 h-6' : size === 'sm' ? 'w-4 h-4' : 'w-5 h-5'} />
      ) : (
        <span>{getInitials(name)}</span>
      )}
    </div>
  );
}

export default Avatar;
