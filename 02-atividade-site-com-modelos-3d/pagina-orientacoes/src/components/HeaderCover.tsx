import React from 'react';
import { activityConfig } from '../data/config';
import { ArrowLeft } from 'lucide-react';

export const HeaderCover: React.FC = () => {
  return (
    <header className="relative w-full border-b border-slate-200 bg-white">
      {/* Navegação de retorno ao Portal */}
      <div className="bg-slate-50 border-b border-slate-200/80 px-5 sm:px-8 py-2.5">
        <div className="max-w-7xl mx-auto flex items-center justify-between text-xs sm:text-sm">
          <div className="flex items-center gap-4">
            <a
              href="../../../"
              className="inline-flex items-center gap-1.5 font-semibold text-blue-700 hover:text-blue-900 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Portal da disciplina</span>
            </a>
            <a href="../../" className="font-medium text-slate-600 hover:text-blue-700 transition-colors">
              Central da atividade
            </a>
          </div>
          <span className="text-slate-500 hidden sm:inline">
            IFPA Campus Breves · Computação Gráfica
          </span>
        </div>
      </div>

      {/* Conteúdo do Documento no estilo Notion */}
      <div className="max-w-7xl mx-auto px-5 sm:px-8 pt-8 sm:pt-10 pb-8">
        {/* Ícone do documento (Estilo Notion) */}
        <div className="mb-4 flex items-center justify-between">
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-slate-950 flex items-center justify-center select-none transition-transform hover:scale-105" aria-hidden="true">
            <svg viewBox="0 0 64 64" className="w-10 h-10 sm:w-12 sm:h-12">
              <path d="M32 6 56 19v26L32 58 8 45V19z" fill="none" stroke="#ff3d5e" strokeWidth="3" strokeLinejoin="round" />
              <path d="M8 19l24 13 24-13M32 32v26" fill="none" stroke="#3ee6f0" strokeWidth="2.4" />
              <circle cx="32" cy="32" r="4" fill="#ff3d5e" />
            </svg>
          </div>
          
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span>Roteiro Prático Oficial</span>
          </div>
        </div>

        {/* Título Principal em destaque */}
        <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight leading-tight">
          Atividade: {activityConfig.activityTitle}
        </h1>

        {/* Identificação do Professor e Metadados do Documento */}
        <div className="mt-3 flex flex-wrap items-center gap-y-2 text-sm text-slate-600">
          <span className="font-semibold text-blue-700">
            {activityConfig.teacherName} — {activityConfig.institution}
          </span>
          <span className="mx-2 text-slate-300 hidden sm:inline">·</span>
          <span>{activityConfig.discipline}</span>
          <span className="mx-2 text-slate-300 hidden sm:inline">·</span>
          <span className="text-slate-500">{activityConfig.activityEvaluation}</span>
        </div>

        {/* Subtítulo informativo */}
        <p className="mt-4 text-base text-slate-600 leading-relaxed max-w-5xl">
          Guia passo a passo para desenvolvimento em duplas do site interativo{' '}
          <strong className="text-slate-900 font-semibold">{activityConfig.projectName}</strong>, com
          integração de modelos 3D desenvolvidos no Tinkercad, biblioteca Three.js e publicação no Tiiny.host.
        </p>

        {/* Como ler as instruções: mesma convenção do portal */}
        <p className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-500" aria-label="Como ler as instruções">
          <span><span className="ui">Assim</span> nomes de botões, menus e opções</span>
          <span><code className="cod">assim</code> o que se digita e nomes de arquivo</span>
        </p>

        {/* Caixa de Índice / Links Internos Rápidos */}
        <nav aria-label="Índice da Atividade" className="mt-6 p-4 rounded-xl bg-slate-50 border border-slate-200/80 text-sm">
          <div className="flex items-center gap-2 font-semibold text-slate-800 mb-2.5">
            <span>Índice Rápido do Roteiro</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-1.5 text-slate-600">
            <a href="#objetivo" className="hover:text-blue-600 hover:underline flex items-center gap-1.5 py-0.5">
              <span className="font-mono text-xs text-blue-700 w-5">00</span> <span>Objetivo da Atividade</span>
            </a>
            <a href="#previa" className="hover:text-blue-600 hover:underline flex items-center gap-1.5 py-0.5">
              <span className="font-mono text-xs text-blue-700 w-5">··</span> <span>Seu projeto ficará assim!</span>
            </a>
            <a href="#passo-1" className="hover:text-blue-600 hover:underline flex items-center gap-1.5 py-0.5">
              <span className="font-mono text-xs text-blue-700 w-5">01</span> <span>Passo 1: Modelos no Tinkercad</span>
            </a>
            <a href="#passo-2" className="hover:text-blue-600 hover:underline flex items-center gap-1.5 py-0.5">
              <span className="font-mono text-xs text-blue-700 w-5">02</span> <span>Passo 2: Arquivos da pasta</span>
            </a>
            <a href="#passo-3" className="hover:text-blue-600 hover:underline flex items-center gap-1.5 py-0.5">
              <span className="font-mono text-xs text-blue-700 w-5">03</span> <span>Passo 3: Códigos fornecidos</span>
            </a>
            <a href="#passo-4" className="hover:text-blue-600 hover:underline flex items-center gap-1.5 py-0.5">
              <span className="font-mono text-xs text-blue-700 w-5">04</span> <span>Passo 4: Testando o site &amp; GLB</span>
            </a>
            <a href="#passo-5" className="hover:text-blue-600 hover:underline flex items-center gap-1.5 py-0.5">
              <span className="font-mono text-xs text-blue-700 w-5">05</span> <span>Passo 5: Publicação no Tiiny.host</span>
            </a>
            <a href="#passo-6" className="hover:text-blue-600 hover:underline flex items-center gap-1.5 py-0.5">
              <span className="font-mono text-xs text-blue-700 w-5">06</span> <span>Passo 6: Entrega no Classroom</span>
            </a>
            <a href="#criterios" className="hover:text-blue-600 hover:underline flex items-center gap-1.5 py-0.5">
              <span className="font-mono text-xs text-blue-700 w-5">··</span> <span>Critérios de Avaliação</span>
            </a>
          </div>
        </nav>
      </div>
    </header>
  );
};
