import React, {useEffect, useState} from 'react'
import { useParams } from 'react-router-dom'
import { api } from '../services/api'

export default function GroupInvite() {
    const { token } = useParams();

    const [group, setGroup] = useState(null);

    const [message, setMessage] = useState("");

    const [loading, setLoading] = useState(true);

    useEffect(() => {
        async function LoadInvite() {
            try {
                const data = await api(`/groups/invite/${token}`);
                setGroup(data.group);
            } catch (error) {
                setMessage(error.message);
            } finally {
                setLoading(false);
            }
        }

        LoadInvite();
    }, [token]);

    if (loading) {
        return <p>Ladataan kutsua...</p>
    }

    if(!group) {
        return <p>{message || 'Kutsu ei ole voimassa.'}</p>
    }

    const SendJoinRequest = async () => {
        try {
            const data = await api(`/groups/invite/${token}/request`, {
                method: 'POST'
            });

            setMessage(data.message || 'Liittymispyyntö lähetetty onnistuneesti!');
        } catch (error) {
            setMessage(error.message);
        }
    };

  return (
    <div className='group-invite'>
        <h3>{group.name}</h3>

        <p>Haluatko liittyä ryhmään?</p>

        <button onClick={SendJoinRequest}>
            Lähetä liittymispyyntö
        </button>

        {message && <p>{message}</p>}
    </div>
  )
}
