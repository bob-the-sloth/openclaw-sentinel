import { motion } from 'framer-motion';
import { User, Shield, MessageCircle, FileText } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { StaggerContainer, StaggerItem } from '@/components/motion/AnimatedContainers';
import type { Agent } from '@/types/openclaw';

interface SoulViewerProps {
  agent: Agent;
}

export function SoulViewer({ agent }: SoulViewerProps) {
  const { soul } = agent;

  return (
    <StaggerContainer className="grid gap-6">
      {/* Persona Section */}
      <StaggerItem>
        <Card className="border-none shadow-soft bg-card/50 backdrop-blur-sm">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-lg">
              <div className="p-2 rounded-lg bg-primary/10">
                <User className="h-4 w-4 text-primary" />
              </div>
              Persona
            </CardTitle>
          </CardHeader>
          <CardContent>
            <motion.p
              className="text-muted-foreground leading-relaxed text-base"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.2 }}
            >
              "{soul.persona}"
            </motion.p>
          </CardContent>
        </Card>
      </StaggerItem>

      {/* Boundaries & Tone Row */}
      <div className="grid md:grid-cols-2 gap-6">
        {/* Boundaries */}
        <StaggerItem>
          <Card className="border-none shadow-soft bg-card/50 backdrop-blur-sm h-full">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-lg">
                <div className="p-2 rounded-lg bg-destructive/10">
                  <Shield className="h-4 w-4 text-destructive" />
                </div>
                Boundaries
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-3">
                {soul.boundaries.map((boundary, index) => (
                  <motion.li
                    key={index}
                    className="flex items-start gap-3"
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.1 * index + 0.3 }}
                  >
                    <motion.span
                      className="mt-1.5 w-2 h-2 rounded-full bg-destructive/60 shrink-0"
                      whileHover={{ scale: 1.5 }}
                    />
                    <span className="text-muted-foreground text-sm">{boundary}</span>
                  </motion.li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </StaggerItem>

        {/* Tone */}
        <StaggerItem>
          <Card className="border-none shadow-soft bg-card/50 backdrop-blur-sm h-full">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-lg">
                <div className="p-2 rounded-lg bg-accent">
                  <MessageCircle className="h-4 w-4 text-accent-foreground" />
                </div>
                Tone
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                {soul.tone.split(',').map((tone, index) => (
                  <motion.div
                    key={index}
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.1 * index + 0.4 }}
                    whileHover={{ scale: 1.05 }}
                  >
                    <Badge 
                      variant="secondary" 
                      className="px-3 py-1.5 text-sm font-normal"
                    >
                      {tone.trim()}
                    </Badge>
                  </motion.div>
                ))}
              </div>
            </CardContent>
          </Card>
        </StaggerItem>
      </div>

      {/* Context Section */}
      <StaggerItem>
        <Card className="border-none shadow-soft bg-card/50 backdrop-blur-sm">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-lg">
              <div className="p-2 rounded-lg bg-secondary">
                <FileText className="h-4 w-4 text-secondary-foreground" />
              </div>
              Context
            </CardTitle>
          </CardHeader>
          <CardContent>
            <motion.p
              className="text-muted-foreground leading-relaxed"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.5 }}
            >
              {soul.context}
            </motion.p>
          </CardContent>
        </Card>
      </StaggerItem>
    </StaggerContainer>
  );
}
