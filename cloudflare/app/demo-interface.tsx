'use client';

import { useState } from 'react';
import { 
  Button, 
  StatusBadge, 
  Card,
  EmptyState,
  MobileComposeButton,
  useIsMobile 
} from '@/components';
import { Search, Plus, Users, Settings } from 'lucide-react';

export default function InterfaceDemo() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const isMobile = useIsMobile();

  return (
    <div className="min-h-screen bg-background p-6">
      <header className="flex items-center justify-between mb-8">
        <h1 className="text-3xl font-bold">Jamal Studio - Interface Demo</h1>
        <StatusBadge status="success">Versão 2.0</StatusBadge>
      </header>

      {/* Navigation Bar */}
      <div className="mb-6">
        <Card title="Ações Rápidas" className="mb-4">
          <div className="flex flex-wrap gap-3">
            <Button variant="primary" size="lg">
              <Plus size={20} />
              Novo Conteúdo
            </Button>
            <Button variant="secondary" size="lg">
              <Search size={20} />
              Buscar
            </Button>
          </div>
        </Card>
      </div>

      {/* Status Badges Demo */}
      <div className="mb-6">
        <Card title="Status Disponíveis">
          <div className="flex flex-wrap gap-3">
            <StatusBadge status="pending">Pendente</StatusBadge>
            <StatusBadge status="processing">Processando</StatusBadge>
            <StatusBadge status="success">Sucesso</StatusBadge>
            <StatusBadge status="error">Erro</StatusBadge>
            <StatusBadge status="warning">Aviso</StatusBadge>
          </div>
        </Card>
      </div>

      {/* Empty State */}
      <div className="mb-6">
        <EmptyState
          icon={<Search size={48} className="text-accent" />}
          title="Nenhum conteúdo encontrado"
          description="Tente ajustar os filtros ou buscar outro conteúdo."
          action={{
            label: "Limpar filtros",
            onClick: () => console.log('Limpar')
          }}
        />
      </div>

      {/* Responsive Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <Card title="Perfil de Usuário">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-accent/20 flex items-center justify-center">
              <Users size={24} className="text-accent" />
            </div>
            <div>
              <p className="font-semibold">João Silva</p>
              <p className="text-sm text-muted-foreground">@joaosilva</p>
            </div>
          </div>
        </Card>

        <Card title="Configurações">
          <div className="space-y-3">
            <button className="flex items-center w-full gap-3 p-2 rounded-lg hover:bg-accent/10">
              <Settings size={20} />
              <span>Configurações</span>
            </button>
            <button className="flex items-center w-full gap-3 p-2 rounded-lg hover:bg-accent/10">
              <Users size={20} />
              <span>Gestão de Contas</span>
            </button>
          </div>
        </Card>

        <Card title="Estatísticas">
          <div className="text-center">
            <p className="text-3xl font-bold text-accent">1.2k</p>
            <p className="text-sm text-muted-foreground">Conteúdos publicados</p>
          </div>
        </Card>
      </div>

      {/* Mobile Button - only visible on mobile */}
      {isMobile && (
        <MobileComposeButton 
          label="Criar" 
          onClick={() => console.log('Abrir criador')}
        />
      )}
    </div>
  );
}