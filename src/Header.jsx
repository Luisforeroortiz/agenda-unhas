import React from 'react'
import { UserCheck, CalendarHeart } from 'lucide-react'

export default function Header({ modo, setModo }) {
  return (
    <header className="bg-white/95 backdrop-blur-md border-b border-amber-200/70 sticky top-0 z-20 shadow-xs">
      <div className="max-w-5xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <img
            src="/logo.png"
            alt="Bendita Essência Studio"
            className="w-14 h-14 object-contain rounded-xl bg-white p-1 border border-amber-200 shadow-xs"
          />
          <div>
            <h1 className="text-xl font-bold tracking-tight text-[#6b0f24]">
              Bendita Essência Studio
            </h1>
            <p className="text-xs font-medium tracking-widest uppercase text-[#b38728]">
              Beleza · Estética · Bem-Estar · Paranaguá
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setModo('cliente')}
            className={`px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-1.5 transition cursor-pointer ${
              modo === 'cliente'
                ? 'bg-[#6b0f24] text-white shadow-sm'
                : 'bg-amber-50 text-[#6b0f24] hover:bg-amber-100'
            }`}
          >
            <CalendarHeart className="w-4 h-4 text-amber-300"/>
            Agendar
          </button>

          <button
            type="button"
            onClick={() => setModo('admin')}
            className={`px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-1.5 transition cursor-pointer ${
              modo === 'admin'
                ? 'bg-stone-900 text-amber-300 shadow-sm'
                : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
            }`}
          >
            <UserCheck className="w-4 h-4"/>
            Painel
          </button>
        </div>
      </div>
    </header>
  )
}