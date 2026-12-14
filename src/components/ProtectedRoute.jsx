import { useEffect, useRef, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";

import { supabase } from "../lib/supabase";

const ProtectedRoute = ({ children, onReady }) => {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);

  const location = useLocation();
  const readyCalled = useRef(false);

  useEffect(() => {
    let mounted = true;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;

      setSession(nextSession);
      setLoading(false);
    });

    const checkSession = async () => {
      try {
        const { data, error } = await supabase.auth.getSession();

        if (error) throw error;

        if (mounted) {
          setSession(data?.session ?? null);
        }
      } catch (error) {
        console.error("Failed to check session:", error);

        if (mounted) {
          setSession(null);
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    checkSession();

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!loading && session && !readyCalled.current) {
      readyCalled.current = true;
      onReady?.();
    }
  }, [loading, session, onReady]);

  if (loading) {
    return (
      <div className="cs-auth-loading">
        <span>Loading workspace...</span>
      </div>
    );
  }

  if (!session) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return children;
};

export default ProtectedRoute;
