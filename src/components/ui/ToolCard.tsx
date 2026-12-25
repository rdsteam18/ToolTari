import { Link } from 'react-router-dom';

interface ToolCardProps {
  slug: string;
  name: string;
  description: string;
  icon: string;
  popularity?: number;
}

/**
 * iLovePDF-style compact tool card.
 * Mobile: 3-4 per row (icon + name). Desktop: full card with description.
 */
export default function ToolCard({ slug, name, description, icon }: ToolCardProps) {
  return (
    <Link
      to={slug}
      className="group flex flex-col items-center text-center gap-2 p-4 sm:p-5 bg-bg-surface border border-border-base/70 rounded-xl hover:border-primary/50 hover:shadow-medium hover:-translate-y-0.5 transition-all duration-200 h-full focus-visible:ring-2 focus-visible:ring-primary"
    >
      <div className="w-11 h-11 sm:w-14 sm:h-14 rounded-xl bg-primary/10 text-primary flex items-center justify-center group-hover:bg-primary group-hover:text-white transition-colors duration-200 shrink-0">
        <i className={`fas ${icon} text-lg sm:text-2xl`}></i>
      </div>
      <h3 className="font-bold text-sm sm:text-base text-text-primary leading-tight group-hover:text-primary transition-colors line-clamp-2">
        {name}
      </h3>
      <p className="block text-xs text-text-secondary leading-relaxed line-clamp-2">
        {description}
      </p>
    </Link>
  );
}
