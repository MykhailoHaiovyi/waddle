import { Badge } from '@/components/ui/badge';

type TechTagProps = {
  name: string;
};

export function TechTag({ name }: TechTagProps) {
  return <Badge variant="secondary">{name}</Badge>;
}
