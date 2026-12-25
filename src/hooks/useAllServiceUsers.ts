import { useEffect, useState } from 'react';
import { suPropertyService } from '../services/suPropertyService';
import type { ServiceUserMaster } from '../types/masterData';

/** Every Service User, archived included, reloaded when master data changes. */
export function useAllServiceUsers(): ServiceUserMaster[] {
  const [users, setUsers] = useState<ServiceUserMaster[]>([]);
  useEffect(() => {
    let active = true;
    const load = () => {
      suPropertyService.getServiceUsers(undefined, { includeArchived: true })
        .then(res => { if (active && res.success) setUsers(res.data); })
        .catch(err => console.warn('Could not load Service Users for the register:', err));
    };
    load();
    window.addEventListener('sdtracker:masterDataUpdated', load);
    return () => { active = false; window.removeEventListener('sdtracker:masterDataUpdated', load); };
  }, []);
  return users;
}
