import { Link, type LinkProps } from 'react-router-dom';

/** A link in the middle of a text. For a link that looks like a button, use `<Button asChild>`. */
export function TextLink(props: Omit<LinkProps, 'className'>) {
  return <Link className="text-primary hover:underline" {...props} />;
}
