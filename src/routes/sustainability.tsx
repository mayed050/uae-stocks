import Sustainability from '@/features/sustainability/Sustainability'
import { useOpenStock } from './useOpenStock'

export default function SustainabilityPage() {
  return <Sustainability onOpen={useOpenStock()} />
}
